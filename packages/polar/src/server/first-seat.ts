import type { Logger } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { HAMUR_W7234 } from "../diagnostics/HAMUR_W7234.ts"
import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"
import { checkBy, deletedAt } from "./copy.ts"
import { memberWrites, pages } from "./members.ts"
import { customerPath } from "./read-state.ts"
import { isObject } from "./state.ts"
import { isMissing, retrySeconds, refused, type PolarCall } from "./request.ts"

interface Pending {
  customer_id: string
  checkout_id: string
  seat_user: string
  seat_email: string
  seat_due: Date | string
}

type Source = { order_id: string } | { subscription_id: string }
const path = "/v1/customer-seats"
const minute = 60000

async function sourceOf(call: PolarCall, key: string, customer: string) {
  const checkout = await call("GET", `/v1/checkouts/${encodeURIComponent(key)}`)
  if (!checkout.ok && isMissing(checkout)) return null
  if (!checkout.ok) throw refused("GET", "/v1/checkouts/<id>", checkout)
  if (!isObject(checkout.data)) return
  const { status, customer_id: polarId, subscription_id: subscription } = checkout.data
  if (status === "failed" || status === "expired") return null
  if (status !== "succeeded" || typeof polarId !== "string") return
  const buyer = await call("GET", customerPath(customer))
  if (!buyer.ok && isMissing(buyer)) return null
  if (!buyer.ok) throw refused("GET", customerPath(customer), buyer)
  if (!isObject(buyer.data) || buyer.data.id !== polarId) return null
  if (typeof subscription === "string") return { polarId, source: { subscription_id: subscription } as Source }
  const orders = await call("GET", "/v1/orders/", { query: { checkout_id: key, customer_id: polarId, limit: 1 } })
  if (!orders.ok) throw refused("GET", "/v1/orders/", orders)
  const order = isObject(orders.data) && Array.isArray(orders.data.items) ? orders.data.items[0] : undefined
  if (
    !isObject(order) ||
    order.checkout_id !== key ||
    order.customer_id !== polarId ||
    !order.paid ||
    typeof order.id !== "string"
  )
    return
  if (order.status === "refunded") return null
  const source: Source =
    typeof order.subscription_id === "string" ? { subscription_id: order.subscription_id } : { order_id: order.id }
  return { polarId, source }
}

async function assign(
  db: Database,
  server: PolarServer,
  call: PolarCall,
  row: Pending,
  polarId: string,
  source: Source,
  now: () => number,
) {
  const { seat_user: user, seat_email: email, customer_id: id } = row
  const list = await call("GET", path, { query: source })
  if (!list.ok) throw refused("GET", path, list)
  if (!isObject(list.data) || !Array.isArray(list.data.seats)) return false
  const members = await pages(call, `${customerPath(id)}/members`, {})
  const own = members.filter((m) => m.customer_id === polarId)
  const member =
    own.find((m) => m.external_id === user) ??
    own.find(
      (m) =>
        typeof m.email === "string" &&
        m.email.toLowerCase() === email.toLowerCase() &&
        (m.external_id === null || m.external_id === id),
    )
  const target = member?.id
  if (member && typeof target !== "string") return false
  if (typeof target === "string") {
    const prior = await db.first<{
      user_id: string | null
      ended_at: unknown
    }>`select user_id,ended_at from polar_members where server=${server} and member_id=${target}`
    if (prior && (prior.ended_at || (prior.user_id && prior.user_id !== user))) return "blocked"
  }
  const held = list.data.seats.filter(isObject).find((s) => s.member_id === target && s.customer_id === polarId)
  if (held?.status === "revoked" || held?.status === "pending") return true
  let seat: unknown = held
  if (!seat) {
    const body = {
      ...source,
      immediate_claim: true,
      ...(target ? { member_id: target } : { email, external_member_id: user }),
    }
    if (await seatWait(db, server, now)) return false
    const answer = await postSeat(db, server, call, now, path, body)
    if (!answer.ok) {
      if (
        answer.status === 400 &&
        (answer.type === "SeatNotAvailable" ||
          answer.type === "MemberEmailMismatch" ||
          answer.type === "SeatAlreadyAssigned")
      )
        return "blocked"
      throw refused("POST", path, answer)
    }
    seat = answer.data
  }
  if (
    !isObject(seat) ||
    seat.customer_id !== polarId ||
    seat.status !== "claimed" ||
    typeof seat.member_id !== "string" ||
    (target ? seat.member_id !== target : !isObject(seat.member) || seat.member.external_id !== user)
  )
    return false
  await db.batch(
    memberWrites(
      db,
      server,
      id,
      polarId,
      seat.member_id,
      member?.role === "owner" || (isObject(seat.member) && seat.member.role === "owner"),
      user,
      null,
    ),
  )
  return true
}

/** The return, webhook and sync compete for one attempt. A crash leaves a lease and the next attempt checks Polar first. */
export async function firstSeat(
  db: Database,
  server: PolarServer,
  call: PolarCall,
  clock: () => number,
  key: string,
  log: Logger,
) {
  const now = clock()
  const row =
    await db.first<Pending>`select customer_id,checkout_id,seat_user,seat_email,seat_due from polar_checkouts where server=${server} and checkout_id=${key} and seat_user is not null and seat_due<=${new Date(now)}`
  if (!row) return
  const until = new Date(now + 5 * minute)
  const take =
    await db.run`update polar_checkouts set seat_due=${until} where server=${server} and checkout_id=${key} and seat_due=${row.seat_due}`
  if (!take.changes) return
  let done: boolean | "blocked" = false
  try {
    if ((await deletedAt(db, server, row.customer_id)) || (await deletedAt(db, server, row.seat_user))) {
      done = true
      return
    }
    const sale = await sourceOf(call, key, row.customer_id)
    if (!sale) {
      done = sale === null
      return
    }
    done = await assign(db, server, call, row, sale.polarId, sale.source, clock)
    await checkBy(db, server, row.customer_id, new Date(clock() + minute))
  } finally {
    if (done) {
      const cleared =
        await db.run`update polar_checkouts set seat_user=null,seat_email=null,seat_due=null where server=${server} and checkout_id=${key} and seat_due=${until}`
      if (cleared.changes && done === "blocked") log.warn(diagnostic(HAMUR_W7234, { checkout: key }))
    } else
      await db.run`update polar_checkouts set seat_due=${new Date(clock() + minute)} where server=${server} and checkout_id=${key} and seat_due=${until}`
  }
}

export function waitingSeats(db: Database, server: PolarServer, now: number) {
  return db.sql<{
    checkout_id: string
  }>`select checkout_id from polar_checkouts where server=${server} and seat_due<=${new Date(now)} and (paid_at is not null or check_at is null or check_at<=${new Date(now)}) order by seat_due limit 50`
}

export async function seatWait(db: Database, server: PolarServer, now: () => number) {
  const at = now()
  const row = await db.first<{
    due_at: Date | string
  }>`select due_at from polar_sync where server=${server} and name='seats' and due_at>${new Date(at)}`
  return row ? Math.ceil((new Date(row.due_at).getTime() - at) / 1000) : 0
}

export async function postSeat(
  db: Database,
  server: PolarServer,
  call: PolarCall,
  now: () => number,
  path: string,
  body?: object,
) {
  return await call("POST", path, { body }).catch(async (error) => {
    const seconds = retrySeconds(error)
    if (seconds !== undefined) {
      const due = new Date(now() + seconds * 1000)
      if (db.dialect === "mysql")
        await db.run`insert into polar_sync (server,name,due_at,since) values (${server},'seats',${due},${new Date(now())}) on duplicate key update due_at=greatest(due_at,values(due_at))`
      else
        await db.run`insert into polar_sync (server,name,due_at,since) values (${server},'seats',${due},${new Date(now())}) on conflict (server,name) do update set due_at=excluded.due_at where polar_sync.due_at<excluded.due_at`
    }
    throw error
  })
}
