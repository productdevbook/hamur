import type { Database } from "@hamur/db"
import { createError, useLogger, type CursorPage, type HamurEvent } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import type { AdminTenancy, CmsTenant } from "../../types.ts"
import { askExport } from "../export.ts"
import { bindAs, bindJson, iso, statement, timeOf, type Bind } from "../publish.ts"
import { graceEnd, removalOf } from "../purge.ts"
import { revalidateTenant } from "../tenants.ts"
import { changeAddress, lockSite, unlocked } from "./domains.ts"
import { knownUsers } from "./invites.ts"
import type { AdminDeps } from "./types.ts"

export const PLATFORM_ONLY = "Only a user with the platform role may manage the sites."

/** The rows one page of the list holds. */
export const TENANT_PAGE = 50

type Status = CmsTenant["status"]

/** A site as the platform page shows it: nothing of what it holds. */
export interface PlatformTenant {
  id: string
  name: string
  plan: string
  status: Status
  createdAt: string
  /** On a deleted site, when its rows and media go; until then it can be restored. */
  removesAt?: string
  /** The primary domain first. */
  domains: Array<{ host: string; verified: boolean; primary: boolean }>
  /** The counts of `cms_usage` by metric. */
  usage: Record<string, number>
}

/** What `GET platform` answers; `plans` are those a site can be given. */
export interface ListedTenants extends CursorPage<PlatformTenant> {
  plans: string[]
}

/** Whether the request is on the base site of an app with `cms.tenancy`, the one host with the pages of the user's sites and of the platform. */
export const onBaseHost = (event: HamurEvent, { tenancy, tenant }: AdminDeps): boolean =>
  tenancy !== undefined && tenant(event) === BASE_TENANT

/** Whether the file of `cms.users` gives `user` the platform role now. */
export const isPlatform = async (deps: AdminDeps, user: string): Promise<boolean> =>
  (await knownUsers(deps, [user])).get(user)?.platform === true

export async function requirePlatform(deps: AdminDeps, user: string): Promise<void> {
  if (!(await isPlatform(deps, user))) throw createError({ status: 403, message: PLATFORM_ONLY })
}

/** One page of the sites made at run time, by id; those `site.tenants` lists and the base site are the app's own. */
export async function listTenants(
  db: Database,
  { plans, graceDays }: AdminTenancy,
  after: string = "",
): Promise<ListedTenants> {
  const rows = await db.sql<{
    id: string
    name: string
    plan: string
    status: Status
    created_at: unknown
    deleted_at: unknown
  }>`SELECT id, name, plan, status, created_at, deleted_at FROM cms_tenants WHERE id > ${after} AND id <> ${BASE_TENANT} ORDER BY id LIMIT ${TENANT_PAGE + 1}`
  const page = rows.slice(0, TENANT_PAGE)
  const tenants = new Map(
    page
      .filter(({ id }) => !listedTenantId(id))
      .map(({ id, name, plan, status, created_at, deleted_at }): [string, PlatformTenant] => [
        id,
        {
          id,
          name,
          plan,
          status,
          createdAt: iso(created_at)!,
          ...(status === "deleting" && deleted_at !== null ? { removesAt: removalOf(deleted_at, graceDays) } : {}),
          domains: [],
          usage: {},
        },
      ]),
  )
  if (tenants.size) {
    const of = (text: string, order = "") =>
      statement(
        (bind) => `${text} WHERE tenant_id IN (${[...tenants.keys()].map((id) => bind(id)).join(", ")})${order}`,
      )
    const domains = await db.sql<{
      tenant_id: string
      host: string
      verified_at: unknown
      is_primary: number | string
    }>`${of("SELECT tenant_id, host, verified_at, is_primary FROM cms_domains", " ORDER BY is_primary DESC, host")}`
    for (const { tenant_id, host, verified_at, is_primary } of domains)
      tenants.get(tenant_id)!.domains.push({ host, verified: verified_at !== null, primary: Number(is_primary) === 1 })
    const usage = await db.sql<{
      tenant_id: string
      metric: string
      value: number | string
    }>`${of("SELECT tenant_id, metric, value FROM cms_usage", " ORDER BY metric")}`
    for (const { tenant_id, metric, value } of usage) tenants.get(tenant_id)!.usage[metric] = Number(value)
  }
  return {
    items: [...tenants.values()],
    nextCursor: rows.length > TENANT_PAGE ? page.at(-1)!.id : null,
    plans: Object.keys(plans).filter((plan) => plans[plan] === "rows"),
  }
}

/** The statuses the platform moves a site between; it deletes a site of either and restores one to either. */
const STATUSES = ["active", "suspended"] as const

const isStanding = (status: Status) => STATUSES.some((one) => one === status)

interface TenantState {
  plan: string
  status: Status
}

/** What a change of a site answers. */
export interface ChangedTenant extends TenantState {
  id: string
  removesAt?: string
  notice?: string
}

/** The `plan`, the `status` or both of `PATCH platform/<id>`. */
function changeOf(body: Record<string, unknown>, { plans }: AdminTenancy): Partial<TenantState> {
  const bad = (message: string) => createError({ status: 400, message })
  const shown = (value: unknown) => JSON.stringify(value) ?? String(value)
  const { plan, status, ...others } = body
  const [other] = Object.keys(others)
  if (other !== undefined) throw bad(`a site has no key ${shown(other)} this API changes`)
  if (plan === undefined && status === undefined) throw bad("Send the plan, the status or both")
  if (plan !== undefined && (typeof plan !== "string" || !Object.hasOwn(plans, plan)))
    throw bad(`plan must be a plan of cms.plans: ${Object.keys(plans).map(shown).join(", ")} (got ${shown(plan)})`)
  if (status !== undefined && !STATUSES.some((one) => one === status))
    throw bad(`status must be "active" or "suspended" (got ${shown(status)})`)
  if (plan !== undefined && plans[plan] !== "rows")
    throw createError({
      status: 501,
      message: `Plan ${shown(plan)} needs a database per site, which is not built yet; choose one whose isolation is "rows"`,
    })
  return {
    ...(plan === undefined ? {} : { plan }),
    ...(status === undefined ? {} : { status: status as Status }),
  }
}

/** The plan and the status of site `id`; the 404 of one the platform does not manage. */
async function stateOf(db: Database, id: string): Promise<TenantState & { deletedAt: unknown }> {
  const row =
    id === BASE_TENANT || listedTenantId(id)
      ? undefined
      : await db.first<
          TenantState & { deleted_at: unknown }
        >`SELECT plan, status, deleted_at FROM cms_tenants WHERE id = ${id}`
  if (!row) throw createError({ status: 404, message: `no site ${JSON.stringify(id)}` })
  return { plan: row.plan, status: row.status, deletedAt: row.deleted_at }
}

interface Move {
  id: string
  user: string
  from: TenantState
  to: TenantState
  /** `deleted_at` of a site that is deleted now; `null` for any other. */
  deletedAt: Date | null
  now: Date
  /** A condition on the row beside its plan and its status. */
  where?(bind: Bind): string
}

/**
 * Moves site `id` from one plan and status to another while it has the first, as one batch with two audit rows: the base site's names
 * `user`, and the site's own names nobody, since its members are not told who runs the platform. Another status drops what this instance
 * and the CDN keep of the site; `notice` says when the CDN could not be purged.
 */
async function moveTenant(
  event: HamurEvent,
  db: Database,
  { id, user, from, to, deletedAt, now, where }: Move,
): Promise<{ notice?: string }> {
  const asRead = (bind: Bind) =>
    `id = ${bind(id)} AND plan = ${bind(from.plan)} AND status = ${bind(from.status)}${where ? ` AND ${where(bind)}` : ""}`
  const note = (tenant: string, actor: string | null, detail: Record<string, unknown>) =>
    statement((bind, dialect) => {
      const columns = [
        bindAs(bind, dialect, tenant, "text"),
        bindAs(bind, dialect, crypto.randomUUID(), "text"),
        bindAs(bind, dialect, now, "timestamptz"),
        bindAs(bind, dialect, actor, "text"),
        "'platform'",
        bindJson(bind, dialect, detail),
      ]
      return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM cms_tenants WHERE ${asRead(bind)}`
    })
  const states = { from, to }
  const move = statement((bind, dialect) => {
    const set = [
      `plan = ${bind(to.plan)}`,
      `status = ${bind(to.status)}`,
      `deleted_at = ${bindAs(bind, dialect, deletedAt, "timestamptz")}`,
    ]
    return `UPDATE cms_tenants SET ${set.join(", ")} WHERE ${asRead(bind)}`
  })
  const write = async () => {
    const [, , , { changes }] = await unlocked(() =>
      db.batch([
        db.run`${lockSite(id)}`,
        db.run`${note(id, null, states)}`,
        db.run`${note(BASE_TENANT, user, { site: id, ...states })}`,
        db.run`${move}`,
      ]),
    )
    if (changes > 0) await revalidateTenant(id, `${to.status} on plan ${JSON.stringify(to.plan)}`)
    return changes
  }
  const { written, ...noticed }: { written: number; notice?: string } =
    to.status === from.status ? { written: await write() } : await changeAddress(event, db, id, write)
  if (written === 0)
    throw createError({
      status: 409,
      message: `Site ${JSON.stringify(id)} changed meanwhile. Reload to see the change.`,
    })
  return noticed
}

const notOne = (id: string, status: Status, done: string) =>
  createError({
    status: 409,
    message: `Site ${JSON.stringify(id)} is ${status}; only an active or a suspended one is ${done}`,
  })

/**
 * Changes the plan, the status or both of site `id`. The status of a deleted site is a restore, in the days of grace only: the statement
 * that writes it asks for them again, so it never takes back a site whose removal began.
 */
export async function changeTenant(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  id: string,
  body: Record<string, unknown>,
): Promise<ChangedTenant> {
  const { graceDays } = deps.tenancy!
  const change = changeOf(body, deps.tenancy!)
  const db = deps.db()
  const { deletedAt, ...from } = await stateOf(db, id)
  const now = new Date()
  const to: TenantState = { ...from, ...change }
  if (from.status === "deleting" && change.status !== undefined) {
    const end = graceEnd(graceDays, now)
    if (deletedAt === null || timeOf(deletedAt) <= end.getTime())
      throw createError({
        status: 409,
        message: `Site ${JSON.stringify(id)} was deleted ${graceDays} days ago or more; its data is being removed`,
      })
    const where = (bind: Bind) => `deleted_at > ${bind(end)}`
    return { id, ...to, ...(await moveTenant(event, db, { id, user, from, to, deletedAt: null, now, where })) }
  }
  if (!isStanding(from.status)) throw notOne(id, from.status, "changed")
  if (to.plan === from.plan && to.status === from.status) return { id, ...to }
  return { id, ...to, ...(await moveTenant(event, db, { id, user, from, to, deletedAt: null, now })) }
}

/**
 * Deletes site `id`: it answers no request from now on, an export of it is asked for, and `cms:purge` removes its rows and its media
 * once the days of grace are over. An export that cannot be asked for now is asked for by `cms:purge`, which removes no site without one.
 */
export async function deleteTenant(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  id: string,
): Promise<ChangedTenant> {
  const { graceDays } = deps.tenancy!
  const db = deps.db()
  const { deletedAt: _, ...from } = await stateOf(db, id)
  if (!isStanding(from.status)) throw notOne(id, from.status, "deleted")
  const now = new Date()
  const to: TenantState = { plan: from.plan, status: "deleting" }
  const noticed = await moveTenant(event, db, { id, user, from, to, deletedAt: now, now })
  try {
    if (deps.exports) await askExport(deps.exports, id, now)
  } catch (error) {
    useLogger(event)
      .child({ name: "cms" })
      .error(
        error,
        `cms: the export of the deleted site ${JSON.stringify(id)} could not be asked for; cms:purge asks again`,
      )
  }
  return { id, ...to, removesAt: removalOf(now, graceDays), ...noticed }
}
