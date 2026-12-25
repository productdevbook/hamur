import { fail, type HamurEvent, type ActionFailure } from "hamur/server"
import { DiagnosticError, clearMemo } from "hamur/server/internal"
import type { ProductName } from "../index.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { customerId } from "./customer.ts"
import { deletedAt } from "./copy.ts"
import { postSeat } from "./first-seat.ts"
import { memberWrites, pages } from "./members.ts"
import { orderOf } from "./orders.ts"
import { customerPath } from "./read-state.ts"
import { refused, retrySeconds, unreadable } from "./request.ts"
import { isRunning, type Shop } from "./shop.ts"
import { isObject } from "./state.ts"
import {
  acceptInvite,
  delayAssignment,
  rememberInvite,
  roster,
  seatPath,
  takePlace,
  type Source,
} from "./seat-claims.ts"

export interface Seat {
  id: string
  user: string | null
  email: string
  status: "pending" | "claimed"
}
export interface SeatGroup {
  id: string
  product: ProductName
  total: number
  free: number
  seats: Seat[]
}
export type SeatFailure = { reason: "none" | "unpaid" | "full" | "email" } | { reason: "wait"; seconds: number }
interface Purchase {
  checkout: string | null
  id: string
  product: ProductName
  source: Source
}
interface Place extends Seat {
  member: string
  place: string
}
interface Group extends Purchase {
  total: number
  free: number
  seats: Place[]
}
const visible = ({ id, user, email, status }: Seat): Seat => ({ id, user, email, status })
const key = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

export function createSeats(shop: Shop, later: (work: () => Promise<void>) => unknown) {
  const { call, server, database, now, names } = shop
  async function purchases(id: string, polarId: string, only?: ProductName) {
    const all: Purchase[] = []
    const unpaid = new Set<string>()
    const orders: string[] = []
    let plans = false
    for (const [name, product] of Object.entries(names.products)) {
      if (product.per !== "seat" || (only && only !== name)) continue
      if (product.interval) plans = true
      else orders.push(name)
    }
    if (plans)
      for (const plan of shop.ownOf(await shop.subscriptionsOf(id, { polarId }))) {
        if (names.products[plan.product]?.per !== "seat" || (only && only !== plan.product)) continue
        if (!isRunning(plan)) {
          unpaid.add(plan.product)
          continue
        }
        all.push({
          checkout: typeof plan.data.checkout_id === "string" ? plan.data.checkout_id : null,
          id: plan.id,
          product: plan.product,
          source: { subscription_id: plan.id },
        })
      }
    if (orders.length) {
      const rows = await pages(call, "/v1/orders/", {
        customer_id: polarId,
        external_product_id: orders,
        status: ["paid", "partially_refunded"],
        sorting: "created_at",
      })
      for (const data of rows) {
        const row = orderOf(data)
        if (
          !row?.paid ||
          row.customer.id !== polarId ||
          row.customer.deleted ||
          row.subscription ||
          row.full ||
          !row.product
        )
          continue
        const name = await shop.externalIdOf(row.product)
        if (name && orders.includes(name))
          all.push({ checkout: row.checkout, id: row.id, product: name as ProductName, source: { order_id: row.id } })
      }
    }
    return { all, unpaid }
  }
  async function held(event: HamurEvent, only?: ProductName) {
    const { id, linked } = await shop.buyer(event)
    const polarId = linked?.polarId ?? (await shop.customerAt(id))?.id
    const groups: Group[] = []
    if (!polarId) return { id, polarId, groups, unpaid: false }
    const { all, unpaid } = await purchases(id, polarId, only)
    const bindings = await database().sql<{
      member_id: string
      user_id: string | null
      ended_at: unknown
    }>`select member_id,user_id,ended_at from polar_members where server=${server} and customer_id=${id} and polar_id=${polarId}`
    const byMember = new Map(bindings.map((m) => [m.member_id, m]))
    for (const purchase of all) {
      const list = await roster(call, purchase.source)
      if (!list) continue
      const seats: Place[] = []
      for (const s of list.rows) {
        if (s.status === "revoked") continue
        const m = s.member
        if (
          s.customer_id !== polarId ||
          typeof s.id !== "string" ||
          typeof s.member_id !== "string" ||
          !key.test(s.id) ||
          !key.test(s.member_id) ||
          !isObject(m) ||
          m.id !== s.member_id ||
          m.customer_id !== polarId ||
          typeof m.email !== "string" ||
          (s.status !== "pending" && s.status !== "claimed")
        )
          throw unreadable("answered with an incomplete seat")
        const row = byMember.get(s.member_id)
        seats.push({
          id: s.id + "." + s.member_id,
          place: s.id,
          member: s.member_id,
          user: row?.ended_at ? null : (row?.user_id ?? null),
          email: m.email,
          status: s.status,
        })
      }
      groups.push({ ...purchase, free: list.free, total: list.total, seats })
    }
    return { id, polarId, groups, unpaid: !!only && unpaid.has(only) }
  }

  async function changed(event: HamurEvent, id: string) {
    await shop.readAgain(id)
    clearMemo(event)
    later(async () => {
      await shop.sleep(2000)
      await shop.refresh(id)
      await shop.readAgain(id)
    })
  }

  async function give(
    event: HamurEvent,
    product: ProductName,
    person: { id?: string; email: string },
    invite: boolean,
    again = true,
  ): Promise<Seat | ActionFailure<SeatFailure>> {
    const db = database()
    if (shop.productOf("assignSeat", product).per !== "seat")
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "assignSeat: product",
        expected: "a product sold by the seat",
        shown: product,
      })
    const email = typeof person.email === "string" ? person.email.trim().toLowerCase() : ""
    const user = person.id === undefined ? null : customerId("assignSeat: id", person.id)
    const failEmail = () => fail(409, { reason: "email" as const })
    const wait = (seconds: number) => {
      event.response.headers.set("retry-after", String(seconds))
      return fail(429, { reason: "wait" as const, seconds })
    }
    const { id, polarId, groups, unpaid } = await held(event, product)
    if (!polarId || !groups.length) return fail(409, { reason: unpaid ? "unpaid" : "none" })
    if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 191 || (user && (await deletedAt(db, server, user))))
      return failEmail()
    const members = (await pages(call, customerPath(id) + "/members", {})).filter((m) => m.customer_id === polarId)
    const byId = user ? members.find((m) => m.external_id === user) : undefined
    const byEmail = members.find((m) => typeof m.email === "string" && m.email.toLowerCase() === email)
    if (byId && byEmail && byEmail.id !== byId.id) return failEmail()
    const member = byId ?? byEmail
    const target = typeof member?.id === "string" ? member.id : undefined
    if (user && member?.external_id === id && user !== id) return failEmail()
    if (target) {
      const prior = await db.first<{
        user_id: string | null
        ended_at: unknown
      }>`select user_id,ended_at from polar_members where server=${server} and member_id=${target}`
      if (prior?.ended_at || (user && prior?.user_id && prior.user_id !== user)) return failEmail()
      if (user && !prior?.user_id && member?.external_id && member.external_id !== user && member.external_id !== id)
        return failEmail()
    }
    const match = (s: Place) =>
      s.member === target || (user !== null && s.user === user) || s.email.toLowerCase() === email
    const existing = groups.find((g) => g.seats.some(match))
    const group = existing ?? groups.find((g) => g.free > 0)
    if (!group) return fail(409, { reason: "full" })
    const seat = group.seats.find(match)
    if (seat && ((target && target !== seat.member) || (user && seat.user && seat.user !== user))) return failEmail()

    async function save(s: Place, owner: boolean) {
      await db.batch(memberWrites(db, server, id, polarId!, s.member, owner, user, s.email))
      const binding = await db.first<{
        user_id: string | null
        ended_at: unknown
      }>`select user_id,ended_at from polar_members where server=${server} and member_id=${s.member} and customer_id=${id} and polar_id=${polarId!}`
      if (!binding || binding.ended_at || (user && binding.user_id !== user)) return failEmail()
      if (s.status === "pending") {
        const claim = await rememberInvite(
          db,
          server,
          s.member,
          group!.source,
          s.place,
          invite ? undefined : new Date(now()),
        )
        if (!invite) {
          if (!claim) return wait(60)
          const result = await acceptInvite(db, server, call, now, claim, event.log)
          if (typeof result === "number") return wait(result)
          if (result === "blocked") return fail(409, { reason: "full" as const })
          const current = (await held(event, product)).groups
            .find((g) => g.id === group!.id)
            ?.seats.find((item) => item.member === s.member && item.status === "claimed")
          if (!current) return failEmail()
          s = current
        }
      }
      await changed(event, id)
      return visible({ ...s, user: binding.user_id })
    }
    if (seat?.status === "claimed") return save(seat, member?.role === "owner")
    const pause = await delayAssignment(db, server, now)
    if (pause) return wait(pause)
    if (seat && invite) {
      const path = seatPath + "/" + encodeURIComponent(seat.place) + "/resend"
      const sent = await postSeat(db, server, call, now, path)
      if (!sent.ok) throw refused("POST", path, sent)
      return save(seat, member?.role === "owner")
    }
    if (seat) return save(seat, member?.role === "owner")
    const personId = target
    const body = {
      ...group.source,
      immediate_claim: !invite,
      ...(personId ? { member_id: personId } : { email, ...(user ? { external_member_id: user } : {}) }),
    }
    const result = await postSeat(db, server, call, now, seatPath, body)
    if (!result.ok) {
      if (
        again &&
        (result.type === "SeatAlreadyAssigned" ||
          result.type === "SeatNotAvailable" ||
          result.type === "MemberEmailMismatch")
      )
        return give(event, product, person, invite, false)
      if (result.type === "SeatNotAvailable") return fail(409, { reason: "full" })
      if (result.status === 400 || result.status === 422) return failEmail()
      throw refused("POST", seatPath, result)
    }
    const s = result.data
    if (
      !isObject(s) ||
      s.customer_id !== polarId ||
      typeof s.id !== "string" ||
      typeof s.member_id !== "string" ||
      !isObject(s.member) ||
      s.member.id !== s.member_id ||
      s.member.customer_id !== polarId ||
      typeof s.member.email !== "string" ||
      (personId ? s.member_id !== personId : s.member.email.toLowerCase() !== email) ||
      (s.status !== "claimed" && s.status !== "pending")
    )
      throw unreadable("answered without the assigned seat")
    return save(
      { place: s.id, id: s.id + "." + s.member_id, member: s.member_id, user, email: s.member.email, status: s.status },
      s.member.role === "owner",
    )
  }

  return {
    async getSeats(event: HamurEvent): Promise<SeatGroup[]> {
      return (await held(event)).groups.map(({ id, product, total, free, seats }) => ({
        id,
        product,
        total,
        free,
        seats: seats.map(visible),
      }))
    },
    async assignSeat(
      event: HamurEvent,
      product: ProductName,
      person: { id?: string; email: string },
      options?: { invite?: true },
    ): Promise<Seat | ActionFailure<SeatFailure>> {
      try {
        return await give(event, product, person, options?.invite === true)
      } catch (error) {
        const seconds = retrySeconds(error)
        if (seconds === undefined) throw error
        event.response.headers.set("retry-after", String(seconds))
        return fail(429, { reason: "wait", seconds })
      }
    },
    async revokeSeat(event: HamurEvent, seat: string) {
      const parts = typeof seat === "string" ? seat.split(".") : []
      if (parts.length !== 2 || !parts.every((p) => key.test(p)))
        throw new DiagnosticError(HAMUR_E7201, {
          subject: "revokeSeat: seat",
          expected: "an ID returned by getSeats",
          shown: typeof seat,
        })
      const { id, polarId, groups } = await held(event)
      if (!polarId) return
      const db = database()
      await db.run`delete from polar_seat_claims where server=${server} and member_id=${parts[1]!} and seat_id=${parts[0]!} and exists(select 1 from polar_members where server=${server} and customer_id=${id} and polar_id=${polarId} and member_id=${parts[1]!})`
      for (const group of groups) {
        const found = group.seats.find((s) => s.id === seat)
        if (!found) continue
        // The list can span many purchases. Check this place again just before removal.
        const current = await roster(call, group.source)
        if (
          !current?.rows.some(
            (s) =>
              s.id === found.place &&
              s.member_id === found.member &&
              s.customer_id === polarId &&
              (s.status === "pending" || s.status === "claimed"),
          )
        )
          return
        if (group.checkout)
          await db.run`update polar_checkouts set seat_user=null,seat_email=null,seat_due=null where server=${server} and customer_id=${id} and checkout_id=${group.checkout} and (seat_user=${found.user} or (${found.user === null ? 1 : 0}=1 and lower(seat_email)=${found.email.toLowerCase()}))`
        await takePlace(call, found.place)
        await changed(event, id)
        return
      }
    },
  }
}
