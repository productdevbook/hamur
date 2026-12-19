import type { Database } from "@hamur/db"
import { createError, type CursorPage, type HamurEvent } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import type { AdminTenancy, CmsTenant } from "../../types.ts"
import { bindAs, bindJson, iso, statement } from "../publish.ts"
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
export async function listTenants(db: Database, { plans }: AdminTenancy, after: string = ""): Promise<ListedTenants> {
  const rows = await db.sql<{
    id: string
    name: string
    plan: string
    status: Status
    created_at: unknown
  }>`SELECT id, name, plan, status, created_at FROM cms_tenants WHERE id > ${after} AND id <> ${BASE_TENANT} ORDER BY id LIMIT ${TENANT_PAGE + 1}`
  const page = rows.slice(0, TENANT_PAGE)
  const tenants = new Map(
    page
      .filter(({ id }) => !listedTenantId(id))
      .map(({ id, name, plan, status, created_at }): [string, PlatformTenant] => [
        id,
        { id, name, plan, status, createdAt: iso(created_at)!, domains: [], usage: {} },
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

/** The statuses the platform moves a site between. */
const STATUSES = ["active", "suspended"] as const

interface TenantState {
  plan: string
  status: Status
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

/**
 * Changes the plan, the status or both of site `id`, as one batch with two audit rows: the base site's names `user`, and the site's own
 * names nobody, since its members are not told who runs the platform. Another status drops what this instance and the CDN keep of the
 * site; `notice` says when the CDN could not be purged.
 */
export async function changeTenant(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  id: string,
  body: Record<string, unknown>,
): Promise<{ id: string; plan: string; status: Status; notice?: string }> {
  const change = changeOf(body, deps.tenancy!)
  const db = deps.db()
  const from =
    id === BASE_TENANT || listedTenantId(id)
      ? undefined
      : await db.first<TenantState>`SELECT plan, status FROM cms_tenants WHERE id = ${id}`
  if (!from) throw createError({ status: 404, message: `no site ${JSON.stringify(id)}` })
  if (!STATUSES.some((one) => one === from.status))
    throw createError({
      status: 409,
      message: `Site ${JSON.stringify(id)} is ${from.status}; only an active or a suspended one is changed`,
    })
  const to: TenantState = { plan: from.plan, status: from.status, ...change }
  if (to.plan === from.plan && to.status === from.status) return { id, ...to }
  const now = new Date()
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
      return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM cms_tenants WHERE id = ${bind(id)} AND plan = ${bind(from.plan)} AND status = ${bind(from.status)}`
    })
  const states = { from: { plan: from.plan, status: from.status }, to }
  const write = async () => {
    const [, , , { changes }] = await unlocked(() =>
      db.batch([
        db.run`${lockSite(id)}`,
        db.run`${note(id, null, states)}`,
        db.run`${note(BASE_TENANT, user, { site: id, ...states })}`,
        db.run`UPDATE cms_tenants SET plan = ${to.plan}, status = ${to.status} WHERE id = ${id} AND plan = ${from.plan} AND status = ${from.status}`,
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
  return { id, ...to, ...noticed }
}
