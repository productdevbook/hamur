import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import { sellsSeats } from "./billing.ts"
import { pages } from "./members.ts"
import { HAMUR_W7233 } from "../diagnostics/HAMUR_W7233.ts"
import { diagnostic, clearMemo, DiagnosticError } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import type { Names } from "./billing.ts"
import { runningEvent } from "./access.ts"
import type { Asking } from "./asking.ts"
import { readCheckoutState } from "./checkout-state.ts"
import { dueOfDeleted, hasCheckout, moveCheck, takeCheck, type DueCheckout } from "./checkouts.ts"
import { deleteAgain, dueDeletions, markDeleted, moveDeletion, type DueDeletion } from "./copy.ts"
import { customerId } from "./customer.ts"
import { dueLinks, moveLink, settleLink, type DueLink } from "./links.ts"
import { customerPath } from "./read-state.ts"
import { isMissing, PolarRefusedError, refused, type PolarCall } from "./request.ts"
import { openSubscriptions } from "./shop.ts"
import { isObject } from "./state.ts"
import type { Usage } from "./usage.ts"

export interface DeletionsOptions {
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  usage: Pick<Usage, "sendSoon" | "isUnsent">
  /** Runs `work` once the answer of the request is sent, or at once where there is no request. */
  later(work: () => Promise<void>): Promise<void> | void
  log(): Logger
  now(): number
}

export interface Deletions {
  deleteCustomer(id: string | number): Promise<void>
  /** Deletes at Polar the customers that are due, and ends there what the due links say. */
  sendDue(run: { asking: Asking; goesOn(): boolean }): Promise<void>
  /** Whether a customer is due to be deleted at Polar, a link to be looked at, or a checkout of a deleted account to be looked at. */
  isDue(): Promise<boolean>
  /** Looks at the checkouts a deleted account can still pay, and ends what came of those it has paid. */
  followCheckouts(run: { asking: Asking; goesOn(): boolean }): Promise<void>
}

const MINUTE = 60_000
/** Longer than the request can take, so that a claim lapses only when its process is gone. */
const CLAIM = 2 * MINUTE
/** When a deletion is tried again that Polar did not answer, and one it refused. */
const UNANSWERED = 10 * MINUTE
const REFUSED = 60 * MINUTE
/** How long a deletion waits for the usage of the customer, which Polar counts for nobody after it. */
const USAGE_FOR = 120 * MINUTE
const MOST = 100
/** How often a checkout is looked at; a trial, which no webhook may tell of, is a day at least. */
const LOOK = 60 * MINUTE
/** How long after it expires a checkout has its last look, for two clocks that differ, and is given up that cannot be read. */
const OVER = 5 * MINUTE
const GIVEN_UP = 7 * 24 * 60 * MINUTE
const SUBSCRIPTIONS = "/v1/subscriptions/"

/** Ends what a customer has here, and later at Polar. */
export function createDeletions({
  server,
  names,
  database,
  call,
  usage,
  later,
  log,
  now,
}: DeletionsOptions): Deletions {
  const at = (ms = 0) => new Date(now() + ms)
  const seats = sellsSeats(names)
  const dueMembers = () =>
    database().sql<{
      member_id: string
      polar_id: string
      due_at: Date | string
    }>`select member_id,polar_id,due_at from polar_members where server=${server} and ended_at is not null and due_at<=${at()} order by due_at limit 100`
  async function removeMembers(run?: { asking: Asking; goesOn(): boolean }) {
    const db = database()
    for (const row of await dueMembers()) {
      if (run && !run.goesOn()) return
      try {
        await removeMember(db, row)
      } catch (error) {
        log().error(`polar: member removal will be retried: ${(error as Error).message}`)
        // Report the failure at the end of sync without closing the gate on unrelated deletions.
        if (run) run.asking.error ??= { value: error }
        // One missing scope affects every member, but not customer deletion.
        if (error instanceof DiagnosticError) break
      }
    }
  }

  async function removeMember(db: Database, row: Awaited<ReturnType<typeof dueMembers>>[number]) {
    const { member_id: member, polar_id: polar } = row
    if (
      !(
        await db.run`update polar_members set due_at=${at(CLAIM)} where server=${server} and member_id=${member} and due_at=${row.due_at}`
      ).changes
    )
      return
    const path = `/v1/customers/${encodeURIComponent(polar)}/members/${encodeURIComponent(member)}`
    const result = await call("DELETE", path)
    // A member can have become the last owner since the grant was settled.
    if (!result.ok && result.status === 422 && result.type === "PolarRequestValidationError") {
      // A seat can be taken before the first benefit is granted, or on a product with no benefits.
      const sources: Array<{ order_id: string } | { subscription_id: string }> = []
      for (const sub of await pages(call, "/v1/subscriptions/", { customer_id: polar })) {
        if (
          sub.customer_id === polar &&
          typeof sub.id === "string" &&
          typeof sub.seats === "number" &&
          sub.status !== "canceled"
        )
          sources.push({ subscription_id: sub.id })
      }
      for (const order of await pages(call, "/v1/orders/", { customer_id: polar })) {
        if (
          order.customer_id === polar &&
          typeof order.id === "string" &&
          typeof order.seats === "number" &&
          order.subscription_id === null &&
          order.paid === true
        )
          sources.push({ order_id: order.id })
      }
      for (const query of sources) {
        const answer = await call("GET", "/v1/customer-seats", {
          query,
        })
        if (!answer.ok) throw refused("GET", "/v1/customer-seats", answer)
        if (!isObject(answer.data) || !Array.isArray(answer.data.seats)) return
        for (const seat of answer.data.seats) {
          if (
            !isObject(seat) ||
            seat.member_id !== member ||
            seat.customer_id !== polar ||
            typeof seat.id !== "string" ||
            seat.status === "revoked"
          )
            continue
          const endpoint = `/v1/customer-seats/${encodeURIComponent(seat.id)}`
          const revoked = await call("DELETE", endpoint)
          if (!revoked.ok && !isMissing(revoked)) throw refused("DELETE", endpoint, revoked)
        }
      }
      log().warn(diagnostic(HAMUR_W7233, {}))
      await db.run`update polar_members set due_at=null where server=${server} and member_id=${member}`
    } else if (result.ok || isMissing(result)) {
      await db.run`delete from polar_members where server=${server} and member_id=${member} and ended_at is not null`
    } else throw refused("DELETE", path, result)
  }

  /**
   * Deletes the customer at Polar, which ends their subscriptions, unless another call does or usage of theirs is not sent yet; whether
   * Polar was asked. A failure leaves it for later and is thrown.
   */
  async function remove(due: DueDeletion): Promise<boolean> {
    const until = at(CLAIM)
    if (!(await moveDeletion(database(), server, due, until))) return false
    const claimed = { id: due.id, read: until }
    try {
      if (now() - due.deletedAt.getTime() < USAGE_FOR && (await usage.isUnsent(due.id))) {
        await moveDeletion(database(), server, claimed, at(MINUTE))
        return false
      }
      // Polar leaves ended trials out of the subscriptions it cancels on customer deletion.
      for (const trial of await openSubscriptions(call, { external_customer_id: due.id }, ["trial_ended"]))
        await revoke(trial.id)
      const path = customerPath(due.id)
      const answer = await call("DELETE", path, { query: { anonymize: true } })
      if (!answer.ok && !isMissing(answer)) throw refused("DELETE", path, answer)
      await moveDeletion(database(), server, claimed, null)
      return true
    } catch (error) {
      const wait = error instanceof PolarRefusedError ? REFUSED : UNANSWERED
      await moveDeletion(database(), server, claimed, at(wait)).catch(() => {})
      throw error
    }
  }

  async function removeNow(id: string): Promise<void> {
    try {
      if (seats) await removeMembers()
      if (await usage.isUnsent(id)) await usage.sendSoon()
      for (const due of await dueLinks(database(), server, at(), 1, id)) {
        if (await usage.isUnsent(due.customer)) await usage.sendSoon()
        await unlink(due)
      }
      for (const due of await dueDeletions(database(), server, at(), 1, id)) await remove(due)
    } catch (error) {
      // A Polar that is down is in the log already.
      if ((error as { status?: unknown } | null)?.status !== 503)
        log().error(`polar: a customer is not deleted at Polar yet, polar:sync does it: ${(error as Error).message}`)
    }
  }

  async function revoke(id: string): Promise<void> {
    const path = `${SUBSCRIPTIONS}${encodeURIComponent(id)}`
    const answer = await call("PATCH", path, { body: { revoke: true } })
    if (!answer.ok && !isMissing(answer) && answer.type !== "AlreadyCanceledSubscription")
      throw refused("PATCH", path, answer)
  }

  /**
   * Ends what a deleted account bought here under the customer of another app, which keeps the customer. Only a record of the link stays once nothing was
   * left to end and no checkout can be paid any more. `false` when another call has it; a failure leaves it for later and is thrown.
   */
  async function unlink(due: DueLink): Promise<boolean> {
    const until = at(CLAIM)
    if (!(await moveLink(database(), server, due, until))) return false
    const claimed = { ...due, read: until }
    try {
      if (now() - due.endedAt.getTime() < USAGE_FOR && (await usage.isUnsent(due.customer))) {
        await moveLink(database(), server, claimed, at(MINUTE))
        return false
      }
      // Before the list, which then has what the last of them began.
      const isOpen = await hasCheckout(database(), server, due.customer, at(-OVER))
      const own = (await openSubscriptions(call, { customer_id: due.polarId })).filter(({ product }) => {
        const name = isObject(product) ? product.external_id : undefined
        return typeof name === "string" && Object.hasOwn(names.products, name)
      })
      for (const { id } of own) await revoke(id)
      if (isOpen || own.length || now() - due.endedAt.getTime() < LOOK)
        await moveLink(database(), server, claimed, at(LOOK))
      else await settleLink(database(), server, claimed)
      return true
    } catch (error) {
      const wait = error instanceof PolarRefusedError ? REFUSED : UNANSWERED
      await moveLink(database(), server, claimed, at(wait)).catch(() => {})
      throw error
    }
  }

  /**
   * Cancels what the checkout began for the deleted account. Polar may have sold it to the customer it has deleted, whom no deletion
   * finds again, or by the email address to another account, which keeps it.
   */
  async function cancel({ id, customer }: DueCheckout, polarId: unknown): Promise<void> {
    if (typeof polarId !== "string") return
    for (const item of await openSubscriptions(call, { customer_id: polarId })) {
      if (item.checkout_id !== id) continue
      const holder = isObject(item.customer) ? item.customer.external_id : undefined
      if (typeof holder === "string" && holder !== customer) continue
      await revoke(item.id)
    }
  }

  /** Looks at the checkout of a deleted account; when to look again, `undefined` once nothing can come of it any more. */
  async function follow(checkout: DueCheckout & { deletedAt: Date }): Promise<Date | undefined> {
    const { id, customer, paidAt, expiresAt, deletedAt } = checkout
    // The deletion ended what was bought before it.
    if (paidAt && paidAt <= deletedAt) return undefined
    const { status, customer: polarId } = await readCheckoutState(call, id)
    if (status === "confirmed" && now() - expiresAt.getTime() < GIVEN_UP) return at(MINUTE)
    const last = expiresAt.getTime() + OVER
    if (status !== "succeeded" && status !== "expired" && now() < last)
      return new Date(Math.min(now() + LOOK, Math.max(last, now() + MINUTE)))
    // Whoever bought is a customer of Polar again, and so may be one whose checkout was made while the account was deleted.
    await deleteAgain(database(), server, customer, at(-MINUTE))
    if (status === "succeeded") await cancel(checkout, polarId)
    return undefined
  }

  return {
    async followCheckouts({ asking, goesOn }) {
      const db = database()
      for (const checkout of await dueOfDeleted(db, server, at(), MOST)) {
        if (!goesOn()) return
        try {
          const next = await follow(checkout)
          asking.heard()
          if (next) await moveCheck(db, server, checkout, next)
          else await takeCheck(db, server, checkout)
        } catch (error) {
          asking.failed(error)
          if (now() - checkout.expiresAt.getTime() < GIVEN_UP) await moveCheck(db, server, checkout, at(UNANSWERED))
          else await takeCheck(db, server, checkout)
          if (error instanceof DiagnosticError) return
          if (error instanceof PolarRefusedError) log().error(`polar: ${error.message}`)
        }
      }
    },

    async isDue() {
      if (seats && (await dueMembers()).length) return true
      const db = database()
      return (
        (await dueDeletions(db, server, at(), 1)).length > 0 ||
        (await dueLinks(db, server, at(), 1)).length > 0 ||
        (await dueOfDeleted(db, server, at(), 1)).length > 0
      )
    },

    async deleteCustomer(given) {
      const id = customerId("deleteCustomer: the ID", given)
      // Before anything is written, since Polar could never be asked to delete it.
      customerPath(id)
      await markDeleted(database(), server, id, at(), seats)
      const event = runningEvent()
      if (event) clearMemo(event)
      void later(() => removeNow(id))
    },

    async sendDue(run) {
      const { asking, goesOn } = run
      if (seats && goesOn()) await removeMembers(run)
      const customers = await dueDeletions(database(), server, at(), MOST)
      const links = await dueLinks(database(), server, at(), MOST)
      for (const work of [...customers.map((due) => () => remove(due)), ...links.map((due) => () => unlink(due))]) {
        if (!goesOn()) return
        try {
          if (await work()) asking.heard()
        } catch (error) {
          asking.failed(error)
          if (error instanceof DiagnosticError) return
          if (error instanceof PolarRefusedError) log().error(`polar: ${error.message}`)
        }
      }
    },
  }
}
