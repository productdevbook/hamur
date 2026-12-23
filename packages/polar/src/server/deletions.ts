import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import { clearMemo, DiagnosticError } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import { runningEvent } from "./access.ts"
import type { Asking } from "./asking.ts"
import { readCheckoutState } from "./checkout-state.ts"
import { dueOfDeleted, moveCheck, takeCheck, type DueCheckout } from "./checkouts.ts"
import { deleteAgain, dueDeletions, markDeleted, moveDeletion, type DueDeletion } from "./copy.ts"
import { customerId } from "./customer.ts"
import { customerPath } from "./read-state.ts"
import { isMissing, PolarRefusedError, refused, unavailable, type PolarCall } from "./request.ts"
import { OPEN } from "./shop.ts"
import { isObject } from "./state.ts"
import type { Usage } from "./usage.ts"

export interface DeletionsOptions {
  server: PolarServer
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
  /** Deletes at Polar the customers that are due. */
  sendDue(run: { asking: Asking; goesOn(): boolean }): Promise<void>
  /** Whether a customer is due to be deleted at Polar, or a checkout of a deleted account to be looked at. */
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
export function createDeletions({ server, database, call, usage, later, log, now }: DeletionsOptions): Deletions {
  const at = (ms = 0) => new Date(now() + ms)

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
      if (await usage.isUnsent(id)) await usage.sendSoon()
      for (const due of await dueDeletions(database(), server, at(), 1, id)) await remove(due)
    } catch (error) {
      // A Polar that is down is in the log already.
      if ((error as { status?: unknown } | null)?.status !== 503)
        log().error(`polar: a customer is not deleted at Polar yet, polar:sync does it: ${(error as Error).message}`)
    }
  }

  /**
   * Cancels what the checkout began for the deleted account. Polar may have sold it to the customer it has deleted, whom no deletion
   * finds again, or by the email address to another account, which keeps it.
   */
  async function cancel({ id, customer }: DueCheckout, polarId: unknown): Promise<void> {
    if (typeof polarId !== "string") return
    const answer = await call("GET", SUBSCRIPTIONS, { query: { customer_id: polarId, status: OPEN, limit: 100 } })
    if (!answer.ok) throw refused("GET", SUBSCRIPTIONS, answer)
    const items: unknown = isObject(answer.data) ? answer.data.items : undefined
    if (!Array.isArray(items)) throw unavailable(`answered GET ${SUBSCRIPTIONS} without a list`, {})
    for (const item of items as unknown[]) {
      if (!isObject(item) || typeof item.id !== "string" || item.checkout_id !== id) continue
      const holder = isObject(item.customer) ? item.customer.external_id : undefined
      if (typeof holder === "string" && holder !== customer) continue
      const path = `${SUBSCRIPTIONS}${encodeURIComponent(item.id)}`
      const ended = await call("PATCH", path, { body: { revoke: true } })
      if (!ended.ok && !isMissing(ended) && ended.type !== "AlreadyCanceledSubscription")
        throw refused("PATCH", path, ended)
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
      const db = database()
      return (
        (await dueDeletions(db, server, at(), 1)).length > 0 || (await dueOfDeleted(db, server, at(), 1)).length > 0
      )
    },

    async deleteCustomer(given) {
      const id = customerId("deleteCustomer: the ID", given)
      // Before anything is written, since Polar could never be asked to delete it.
      customerPath(id)
      await markDeleted(database(), server, id, at())
      const event = runningEvent()
      if (event) clearMemo(event)
      void later(() => removeNow(id))
    },

    async sendDue({ asking, goesOn }) {
      for (const due of await dueDeletions(database(), server, at(), MOST)) {
        if (!goesOn()) return
        try {
          if (await remove(due)) asking.heard()
        } catch (error) {
          asking.failed(error)
          if (error instanceof DiagnosticError) return
          if (error instanceof PolarRefusedError) log().error(`polar: ${error.message}`)
        }
      }
    },
  }
}
