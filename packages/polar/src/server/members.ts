import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"
import { customerPath } from "./read-state.ts"
import { lockCustomer } from "./links.ts"
import type { CustomerCopy } from "./copy.ts"
import { refused, unreadable, type PolarCall } from "./request.ts"
import { isObject, type CustomerState, type Grant } from "./state.ts"

interface Member {
  unused_since?: Date | string | null
  email: string | null
  member_id: string
  user_id: string | null
  owner: number
  ended_at: string | Date | null
}

export function memberWrites(
  db: Database,
  server: PolarServer,
  id: string,
  polarId: string,
  member: string,
  owner: boolean,
  user: string | null,
  email: string | null,
): ReturnType<Database["run"]>[] {
  const address = user ? null : (email?.toLowerCase() ?? null)
  // Only a missing binding can be filled. In particular an invitation cannot replace an app ID.
  const write =
    db.dialect === "mysql"
      ? db.run`insert into polar_members(server,member_id,customer_id,polar_id,owner,user_id,email) values (${server},${member},${id},${polarId},${+owner},${user},${address})
 on duplicate key update unused_since=null,owner=if(customer_id=values(customer_id) and polar_id=values(polar_id),values(owner),owner),
 user_id=if(customer_id=values(customer_id) and polar_id=values(polar_id) and ended_at is null,coalesce(user_id,values(user_id)),user_id),email=if(user_id is null,coalesce(email,values(email)),null)`
      : db.run`insert into polar_members(server,member_id,customer_id,polar_id,owner,user_id,email) values (${server},${member},${id},${polarId},${+owner},${user},${address})
 on conflict (server,member_id) do update set unused_since=null,owner=excluded.owner,user_id=coalesce(polar_members.user_id,excluded.user_id),email=case when coalesce(polar_members.user_id,excluded.user_id) is null then coalesce(polar_members.email,excluded.email) else null end
 where polar_members.customer_id=excluded.customer_id and polar_members.polar_id=excluded.polar_id and polar_members.ended_at is null`
  if (!user) return [write]
  // A grant can arrive after deleteCustomer, even while the first seat is being given.
  // Serialize both writes on the same account, then queue any late membership for removal.
  return [
    lockCustomer(db, server, user),
    write,
    db.run`update polar_members set ended_at=${new Date(0)}, due_at=${new Date(0)},email=null
 where server=${server} and member_id=${member} and user_id=${user} and ended_at is null and exists
 (select 1 from polar_customers where server=${server} and id=${user} and deleted_at is not null)`,
  ]
}

/** The ID on the customer is the payer's. A personal account can also hold seats bought by other customers. */
export async function memberCopy(
  db: Database,
  server: PolarServer,
  account: string,
  member?: string,
): Promise<{ id: string; copy: CustomerCopy; payers: Map<string, Date | undefined> }> {
  const user = member ?? account
  const rows = await db.sql<{
    member_id: string | null
    id: string
    primary_id: string
    state: CustomerState | string | null
    as_of: Date | string | null
  }>`
 with buyer as (
   select coalesce(l.customer,${account}) as id,l.polar_id from (select 1 as one) seed
   left join polar_links l on l.server=${server} and l.id=${account} and l.ended_at is null
 ), payers as (
   select id from buyer
   union select customer_id from polar_members where ${member === undefined ? 1 : 0}=1 and server=${server} and user_id=${user} and ended_at is null
 )
 select c.id,b.id as primary_id,c.state,c.as_of,m.member_id
 from payers p cross join buyer b
 join polar_customers c on c.server=${server} and c.id=p.id and c.deleted_at is null and c.delete_at is null
 left join polar_members m on m.server=c.server and m.customer_id=c.id and m.polar_id=c.polar_id and m.ended_at is null
 and (m.user_id=${user} or (${member === undefined ? 1 : 0}=1 and m.owner=1 and m.user_id is null and c.id=b.id))
 where (c.id<>b.id or b.polar_id is null or b.polar_id=c.polar_id)
 and not exists(select 1 from polar_customers gone where gone.server=c.server and gone.id in (${account},${user}) and (gone.deleted_at is not null or gone.delete_at is not null))`
  const benefits: Grant[] = []
  let state: CustomerState | undefined
  let asOf: Date | undefined
  const id = rows[0]?.primary_id ?? account
  const members = new Map(rows.map((row) => [row.member_id, row.id]))
  const payers = new Map<string, Date | undefined>()
  for (const row of rows) {
    if (!row.state || payers.has(row.id)) continue
    payers.set(row.id, row.as_of ? new Date(row.as_of) : undefined)
    const held: CustomerState = typeof row.state === "string" ? JSON.parse(row.state) : row.state
    if (row.id === id) {
      state = held
      asOf = row.as_of ? new Date(row.as_of) : undefined
    }
    for (const grant of held.benefits) {
      if (grant.to === "member" ? grant.member && members.get(grant.member) === row.id : row.id === id)
        benefits.push(row.id === id ? grant : { ...grant, payer: row.id })
    }
  }
  return {
    id,
    payers,
    copy: { state: state || benefits.length ? { subscriptions: [], meters: [], ...state, benefits } : undefined, asOf },
  }
}

type Row = Record<string, unknown>
export async function pages(call: PolarCall, path: string, query: Record<string, string | boolean | string[]>) {
  const rows: Row[] = []
  for (let page = 1; ; page++) {
    const result = await call("GET", path, { query: { ...query, page, limit: 100 } })
    if (!result.ok) throw refused("GET", path, result)
    if (!isObject(result.data) || !Array.isArray(result.data.items)) throw unreadable("answered without a list")
    const items: unknown[] = result.data.items
    rows.push(...items.filter(isObject))
    if (items.length < 100) break
  }
  return rows
}

/** A personal buyer who leaves the seat free can still take it in the portal. A former guest may have no external member ID. */
export async function bindPersonalOwner(
  db: Database,
  server: PolarServer,
  call: PolarCall,
  id: string,
  polarId: string,
  user: string,
) {
  const owners = (await pages(call, `${customerPath(id)}/members`, {})).filter(
    (m) => m.customer_id === polarId && m.role === "owner",
  )
  const owner =
    owners.find((m) => m.external_id === id) ??
    (owners.length === 1 && owners[0]?.external_id === null ? owners[0] : undefined)
  if (typeof owner?.id === "string") await db.batch(memberWrites(db, server, id, polarId, owner.id, true, user, null))
}

/** A member is present on flat plans too. Only the purchase distinguishes them from seats. */
async function resolve(
  call: PolarCall,
  id: string,
  polarId: string,
  state: CustomerState,
  pending: Map<string, Grant>,
  details: Map<string, Row>,
) {
  const subscriptions = new Map(state.subscriptions.map((s) => [s.id, s.seats]))
  const purchases = new Map<string, unknown>()
  for (const row of await pages(call, "/v1/benefit-grants/", { external_customer_id: id, is_granted: true })) {
    const grant = typeof row.id === "string" ? pending.get(row.id) : undefined
    if (
      !grant ||
      row.customer_id !== polarId ||
      row.is_granted !== true ||
      !isObject(row.member) ||
      row.member.id !== row.member_id ||
      row.member.customer_id !== polarId ||
      typeof row.member_id !== "string" ||
      (grant.member && grant.member !== row.member_id)
    )
      continue
    grant.member = row.member_id
    details.set(row.member_id, row.member)
    const subscription = typeof row.subscription_id === "string" ? row.subscription_id : undefined
    const order = typeof row.order_id === "string" ? row.order_id : undefined
    let seats: unknown = subscription ? subscriptions.get(subscription) : undefined
    if (seats === undefined && (subscription || order)) {
      const path = subscription
        ? `/v1/subscriptions/${encodeURIComponent(subscription)}`
        : `/v1/orders/${encodeURIComponent(order!)}`
      if (!purchases.has(path)) {
        const answer = await call("GET", path)
        if (!answer.ok && answer.status === 403) throw refused("GET", path, answer)
        const data = answer.ok && isObject(answer.data) ? answer.data : undefined
        purchases.set(
          path,
          data?.customer_id === polarId && data.id === (subscription ?? order) ? data.seats : undefined,
        )
      }
      seats = purchases.get(path)
    }
    if (seats === null) grant.to = "customer"
    else if (typeof seats === "number") grant.to = "member"
    else if (!subscription && !order && typeof row.manually_granted_at === "string")
      grant.to = row.member.role === "owner" ? "customer" : "member"
    else continue
    delete grant.ask
  }
}

export async function prepareGrants(
  db: Database,
  server: PolarServer,
  id: string,
  polarId: string | undefined,
  held: CustomerState | undefined,
  input: CustomerState,
  call?: PolarCall,
  onFailure?: (error: unknown) => void,
) {
  const previous = new Map(held?.benefits.map((g) => [g.grant, g]))
  const amounts = new Map(held?.subscriptions.map((s) => [s.id, s.seats]))
  const changed = input.subscriptions.some((s) => typeof s.seats === "number" && amounts.get(s.id) === null)
  const pending = new Map<string, Grant>()
  const benefits = input.benefits.map((raw) => {
    const grant = { ...raw }
    const before = previous.get(grant.grant)
    if (!changed && before && before.member === raw.member && before.to && !before.ask)
      return { ...grant, to: before.to }
    grant.to = before && (!before.to || (before.ask && before.to === "customer")) && !changed ? "customer" : "member"
    grant.ask = true
    pending.set(grant.grant, grant)
    return grant
  })
  const state = { ...input, benefits }
  if (!polarId || !benefits.length) return state
  const readMembers = () =>
    db.sql<Member>`select member_id,user_id,owner,ended_at,email,unused_since from polar_members where server=${server} and customer_id=${id} and polar_id=${polarId}`
  const members = new Map((await readMembers()).map((m) => [m.member_id, m]))
  const writes: ReturnType<typeof memberWrites>[] = []
  const details = new Map<string, Row>()
  if (call && pending.size)
    await resolve(call, id, polarId, state, pending, details).catch((error) => onFailure?.(error))
  for (const g of benefits) {
    const member = g.member
    const prior = member ? members.get(member) : undefined
    if (member && !prior?.ended_at) {
      const detail = details.get(member)
      const external = detail ? detail.external_id : g.user
      const owner = detail ? detail.role === "owner" : external === id
      const user = typeof external === "string" && external !== id ? external : null
      const email = external !== id && typeof detail?.email === "string" ? detail.email : null
      if (
        !prior ||
        prior.unused_since ||
        (!prior.user_id && (user || (!prior.email && email))) ||
        (detail && Number(prior.owner) !== +owner)
      ) {
        writes.push(memberWrites(db, server, id, polarId, member, owner, user, email))
        members.set(member, {
          member_id: member,
          user_id: prior?.user_id ?? user,
          owner: +owner,
          ended_at: null,
          email,
        })
      }
    }
  }
  // A concurrent claim or removal may have won. Only the durable binding may reach a listener.
  if (writes.length) {
    // Each group ends at a member boundary so its lock and the deletion check stay in the same transaction.
    for (let i = 0; i < writes.length; i += 30) await db.batch(writes.slice(i, i + 30).flat())
    members.clear()
    for (const row of await readMembers()) members.set(row.member_id, row)
  }
  for (const g of benefits) {
    const who = g.member ? members.get(g.member) : undefined
    if (who?.user_id && !who.ended_at) g.user = who.user_id
    else delete g.user
  }
  return state
}
