import type { Logger } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { HAMUR_W7238 } from "../diagnostics/HAMUR_W7238.ts"
import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"
import { checkBy, deletedAt, readCopy } from "./copy.ts"
import { seatWait, postSeat } from "./first-seat.ts"
import { lockCustomer } from "./links.ts"
import { retrySeconds, isMissing, refused, unreadable, type PolarCall } from "./request.ts"
import { isObject } from "./state.ts"

export type Source = { subscription_id: string } | { order_id: string }
export const seatPath = "/v1/customer-seats"
export async function roster(call: PolarCall, source: Source) {
  const result = await call("GET", seatPath, { query: source })
  if (!result.ok) {
    if (isMissing(result)) return
    throw refused("GET", seatPath, result)
  }
  const data = result.data
  if (
    !isObject(data) ||
    !Array.isArray(data.seats) ||
    typeof data.total_seats !== "number" ||
    typeof data.available_seats !== "number"
  )
    throw unreadable("answered without the seat list")
  return { rows: data.seats.filter(isObject), total: data.total_seats, free: data.available_seats }
}

export async function delayAssignment(db: Database, server: PolarServer, now: () => number) {
  const wait = await seatWait(db, server, now)
  if (wait) return wait
  return (await db.first`select checkout_id from polar_checkouts where server=${server} and seat_user is not null and paid_at>=${new Date(now() - 5 * 60000)} limit 1`)
    ? 60
    : 0
}

export async function takePlace(call: PolarCall, id: string) {
  const path = seatPath + "/" + encodeURIComponent(id)
  const answer = await call("DELETE", path)
  if (!answer.ok && !isMissing(answer)) throw refused("DELETE", path, answer)
}

export async function rememberInvite(
  db: Database,
  server: PolarServer,
  member: string,
  source: Source,
  seat: string,
  start?: Date,
) {
  const plan = "subscription_id" in source
  const purchase = plan ? source.subscription_id : source.order_id
  const due = start ?? null
  if (db.dialect === "mysql")
    await db.run`insert into polar_seat_claims(server,member_id,purchase,subscription,seat_id,due_at) values(${server},${member},${purchase},${+plan},${seat},${due}) on duplicate key update replacing=if(seat_id=values(seat_id),replacing,0),due_at=if(seat_id=values(seat_id),coalesce(due_at,values(due_at)),values(due_at)),seat_id=values(seat_id)`
  else
    await db.run`insert into polar_seat_claims(server,member_id,purchase,subscription,seat_id,due_at) values(${server},${member},${purchase},${+plan},${seat},${due}) on conflict(server,member_id,purchase) do update set replacing=case when polar_seat_claims.seat_id=excluded.seat_id then polar_seat_claims.replacing else 0 end,due_at=case when polar_seat_claims.seat_id=excluded.seat_id then coalesce(polar_seat_claims.due_at,excluded.due_at) else excluded.due_at end,seat_id=excluded.seat_id`
  if (start)
    return db.first<Claim>`select member_id,purchase,subscription,replacing,seat_id,due_at from polar_seat_claims where server=${server} and member_id=${member} and purchase=${purchase} and seat_id=${seat} and due_at<=${start}`
}

interface Claim {
  member_id: string
  purchase: string
  replacing: number
  subscription: number
  seat_id: string
  due_at: string | Date
}

export function dueInvites(db: Database, server: PolarServer, at: Date) {
  return db.sql<Claim>`select member_id,purchase,subscription,replacing,seat_id,due_at from polar_seat_claims where server=${server} and due_at<=${at} order by due_at limit 50`
}

export async function acceptInvite(
  db: Database,
  server: PolarServer,
  call: PolarCall,
  now: () => number,
  row: Claim,
  log: Logger,
) {
  const { member_id: member, purchase, seat_id: seat, subscription } = row
  const until = new Date(now() + 300000)
  const take =
    await db.run`update polar_seat_claims set due_at=${until} where server=${server} and member_id=${member} and purchase=${purchase} and due_at=${row.due_at} and seat_id=${seat}`
  if (!take.changes) return
  let finish = true
  const blocked = () => {
    log.warn(diagnostic(HAMUR_W7238, { purchase }))
    return "blocked" as const
  }
  try {
    const owner = await db.first<{
      user_id: string | null
      customer_id: string
      polar_id: string
    }>`select user_id,customer_id,polar_id from polar_members where server=${server} and member_id=${member} and ended_at is null`
    if (
      !owner ||
      (await deletedAt(db, server, owner.customer_id)) ||
      (owner.user_id && (await deletedAt(db, server, owner.user_id)))
    )
      return
    const source = subscription ? { subscription_id: purchase } : { order_id: purchase }
    const list = await roster(call, source)
    if (!list) return
    const held = list.rows.find((s) => s.id === seat)
    if (list.rows.some((s) => s.member_id === member && s.status === "claimed")) return
    if (held && held.status !== "revoked" && (held.customer_id !== owner.polar_id || held.member_id !== member))
      return row.replacing ? blocked() : undefined
    const pending = held?.status === "pending"
    if (!pending && !row.replacing) return
    if (!pending && list.free <= 0) return blocked()
    const wait = await delayAssignment(db, server, now)
    if (wait) {
      finish = false
      return wait
    }
    if (pending) {
      // A retry can see the place empty even if DELETE never answered.
      if (!row.replacing) {
        const intent =
          await db.run`update polar_seat_claims set replacing=1 where server=${server} and member_id=${member} and purchase=${purchase} and seat_id=${seat} and due_at=${until}`
        if (!intent.changes) return
      }
      await takePlace(call, seat)
    }
    if (
      !(await db.first`select member_id from polar_seat_claims where server=${server} and member_id=${member} and purchase=${purchase} and seat_id=${seat} and due_at=${until} and replacing=1`)
    )
      return
    const answer = await postSeat(db, server, call, now, seatPath, {
      ...source,
      member_id: member,
      immediate_claim: true,
    })
    if (!answer.ok && answer.type !== "SeatAlreadyAssigned") {
      if (isMissing(answer) || answer.status === 400 || answer.status === 422) return blocked()
      throw refused("POST", seatPath, answer)
    }
    await checkBy(db, server, owner.customer_id, new Date(now() + 60000))
  } catch (error) {
    finish = false
    const seconds = retrySeconds(error)
    if (seconds === undefined) throw error
    return seconds
  } finally {
    if (finish)
      await db.run`delete from polar_seat_claims where server=${server} and member_id=${member} and purchase=${purchase} and due_at=${until}`
    else
      await db.run`update polar_seat_claims set due_at=${new Date(now() + 60000)} where server=${server} and member_id=${member} and purchase=${purchase} and due_at=${until}`
  }
}

export async function claimAddress(
  db: Database,
  server: PolarServer,
  call: PolarCall,
  now: () => number,
  email: string,
  user: string,
  log: Logger,
) {
  const rows = await db.sql<{
    member_id: string
    polar_id: string
    customer_id: string
  }>`select member_id,polar_id,customer_id from polar_members where server=${server} and ended_at is null and ((email=${email} and user_id is null) or (user_id=${user} and exists(select 1 from polar_seat_claims c where c.server=polar_members.server and c.member_id=polar_members.member_id and c.due_at is null)))`
  const claimed = new Set<string>()
  for (const { member_id: member, polar_id: polar, customer_id: id } of rows) {
    const path = "/v1/customers/" + encodeURIComponent(polar) + "/members/" + encodeURIComponent(member)
    const check = await call("GET", path)
    if (!check.ok) {
      if (isMissing(check)) continue
      throw refused("GET", path, check)
    }
    const value = check.data
    if (
      !isObject(value) ||
      value.customer_id !== polar ||
      value.id !== member ||
      (value.external_id === id && user !== id) ||
      typeof value.email !== "string" ||
      value.email.toLowerCase() !== email
    )
      continue
    const at = new Date(now())
    const [, write, queued] = await db.batch([
      lockCustomer(db, server, user),
      db.run`update polar_members set user_id=${user},email=null,unused_since=null where server=${server} and member_id=${member} and user_id is null and ended_at is null and email=${email} and not exists(select 1 from polar_customers where server=${server} and id=${id} and (deleted_at is not null or delete_at is not null)) and not exists(select 1 from polar_customers where server=${server} and id=${user} and (deleted_at is not null or delete_at is not null))`,
      db.run`update polar_seat_claims set due_at=${at} where server=${server} and member_id=${member} and due_at is null and exists(select 1 from polar_members where server=${server} and member_id=${member} and user_id=${user} and ended_at is null)`,
    ])
    if (!write.changes && !queued.changes) continue
    claimed.add(id)
    await checkBy(db, server, id, new Date(now() + 60000))
    const pending =
      await db.sql<Claim>`select member_id,purchase,subscription,replacing,seat_id,due_at from polar_seat_claims where server=${server} and member_id=${member} and due_at<=${at}`
    for (const row of pending) await acceptInvite(db, server, call, now, row, log)
  }
  return claimed
}

export async function forgetUnused(db: Database, server: PolarServer, at: Date) {
  const before = new Date(at.getTime() - 100 * 86400000)
  let cursor = ""
  for (;;) {
    const members = await db.sql<{
      member_id: string
      customer_id: string
      polar_id: string
      unused_since: Date | string | null
    }>`select member_id,customer_id,polar_id,unused_since from polar_members where server=${server} and user_id is null and ended_at is null and member_id>${cursor} and (unused_since is null or unused_since<=${before}) order by member_id limit 100`
    if (!members.length) break
    for (const m of members) {
      cursor = m.member_id
      const copy = await readCopy(db, server, m.customer_id, m.polar_id)
      if (copy?.state?.benefits.some((g) => g.member === m.member_id)) continue
      if (!m.unused_since) {
        await db.run`update polar_members set unused_since=${at} where server=${server} and member_id=${m.member_id} and user_id is null`
      } else
        await db.run`delete from polar_members where server=${server} and member_id=${m.member_id} and user_id is null and unused_since<=${before}`
    }
  }
  await db.run`delete from polar_seat_claims where server=${server} and not exists(select 1 from polar_members m where m.server=polar_seat_claims.server and m.member_id=polar_seat_claims.member_id and m.ended_at is null)`
}
