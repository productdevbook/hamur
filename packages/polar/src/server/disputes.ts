import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"
import type { DisputeStatus } from "../events.ts"
import { POLAR_FIELDS } from "../polar-fields.ts"
import { amount, fieldsOf, orNull, readable, text, time } from "./state.ts"
import { isMissing, refused, unreadable, type PolarCall } from "./request.ts"

const stages = POLAR_FIELDS.values.DisputeStatus
const priority: Record<DisputeStatus, number> = {
  early_warning: 0,
  needs_response: 1,
  under_review: 2,
  prevented: 3,
  won: 3,
  lost: 3,
}

export function disputeOf(data: unknown) {
  const result = readable(() => {
    const d = fieldsOf(data)
    const status = stages.find((s) => s === d.status)
    if (!status) return
    const createdAt = time(d.created_at)
    const modified = text(d.modified_at ?? d.created_at)
    // Keep Polar's microseconds and prefer the later stage on an exact tie.
    const micros = (modified.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6)
    const asOf = time(modified).slice(0, -1) + micros + "Z" + priority[status]
    const tax = amount(d.tax_amount)
    return {
      createdAt,
      asOf,
      order: text(d.order_id),
      dispute: text(d.id),
      status,
      amount: amount(d.amount) + tax,
      tax,
      currency: text(d.currency),
      reason: orNull(d.reason, text),
      answerBy: orNull(d.evidence_due_by, time),
    }
  })
  if (!result) throw unreadable("answered without a readable dispute")
  return result
}
export type Dispute = ReturnType<typeof disputeOf>

export async function readDispute(call: PolarCall, id: string) {
  const path = "/v1/disputes/" + encodeURIComponent(id)
  const answer = await call("GET", path)
  if (!answer.ok) {
    if (isMissing(answer)) return
    throw refused("GET", path, answer)
  }
  return disputeOf(answer.data)
}

export function saveDispute(
  db: Database,
  server: PolarServer,
  { dispute, order, status, asOf }: Dispute,
): ReturnType<Database["run"]> {
  return db.dialect === "mysql"
    ? db.run`insert into polar_disputes(server,dispute_id,order_id,status,as_of) values(${server},${dispute},${order},${status},${asOf}) on duplicate key update status=if(as_of<values(as_of),values(status),status),as_of=greatest(as_of,values(as_of))`
    : db.run`insert into polar_disputes(server,dispute_id,order_id,status,as_of) values(${server},${dispute},${order},${status},${asOf}) on conflict(server,dispute_id) do update set status=excluded.status,as_of=excluded.as_of where polar_disputes.as_of<excluded.as_of`
}
