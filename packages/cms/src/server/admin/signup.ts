import type { Database } from "@hamur/db"
import { createError, rateLimit, useLogger, type HamurEvent } from "hamur/server"
import { BASE_TENANT, configuredHost, listedTenantId, toBase64Url } from "hamur/server/internal"
import type { CmsMenuItem } from "../../types.ts"
import { announced, bindJson, records, statement } from "../publish.ts"
import { activateTenant } from "../tenants.ts"
import { limitIn, tellUsage } from "../usage.ts"
import { urlOf } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

/** Why no site can be made while a new one would need a database of its own. */
export const NO_DATABASES =
  'Signup needs sites kept by rows: a database per site is not built yet; set cms.tenancy.isolation, and the isolation of the first plan of cms.plans, to "rows"'

/** The names no site takes, beside those `site.tenants` and the base site have. */
const RESERVED: ReadonlySet<string> = new Set(["www", "admin", "api", "mail", BASE_TENANT])
/** A tenant id that is a host label too, and never one a browser shows as other letters, such as `xn--` (RFC 5891 §4.2.3.1). */
const SLUG = /^(?!..--)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const NAME_MAX = 100

const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

/** Whether the request is on the base site and `cms.tenancy.signup` is on. */
export const offersSignup = (event: HamurEvent, { tenancy, tenant }: AdminDeps): boolean =>
  tenancy?.signup === true && tenant(event) === BASE_TENANT

interface NewSite {
  slug: string
  name: string
  host: string
}

/** The `name` of a site as a body sends it, trimmed, or the 400. */
export function siteName(name: unknown): string {
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    name.length > NAME_MAX ||
    /[\x00-\x1f\x7f]/.test(name) ||
    !name.isWellFormed()
  )
    throw createError({
      status: 400,
      message: `name must be a string of 1 to ${NAME_MAX} characters (got ${shown(name)})`,
    })
  return name.trim()
}

function newSite({ slug, name: given }: Record<string, unknown>, baseDomain: string): NewSite {
  const name = siteName(given)
  const host = typeof slug === "string" && SLUG.test(slug) ? `${slug}.${baseDomain}` : undefined
  if (typeof slug !== "string" || host === undefined || host.length > 253)
    throw createError({
      status: 422,
      message: `slug must be 1 to 63 of a-z, 0-9 and "-", with no "-" at either end and no "--" as its third and fourth characters (got ${shown(slug)})`,
    })
  if (RESERVED.has(slug) || listedTenantId(slug) || configuredHost(host) !== undefined)
    throw createError({ status: 422, message: `${slug} is reserved; choose another address` })
  return { slug, name, host }
}

/** One user's signups; the window counts a refused one too, since each reads which addresses are taken. */
const limit = rateLimit({ limit: 10, window: 3600, key: ({ input }) => `cms-signup:${String(input)}` })

/** The page collections without files whose schema takes a title alone, which can hold the first pages of a site. */
export async function titledPages({ admin, schemas, mixed }: AdminDeps, title: string): Promise<string[]> {
  const pages = admin.collections.filter(({ name, type }) => type === "page" && !mixed?.collections.includes(name))
  const results = await Promise.all(pages.map(({ name }) => schemas[name]?.["~standard"].validate({ title })))
  return pages.filter((_, index) => !results[index]?.issues).map(({ name }) => name)
}

export const welcomeBody = (name: string) => ["root", {}, ["p", {}, `Welcome to ${name}.`]]

/** The new site's first page, in the first collection that can hold one. */
async function firstPage(deps: AdminDeps, name: string) {
  const [collection] = await titledPages(deps, name)
  return collection === undefined
    ? undefined
    : { collection, id: "index", data: { title: name }, body: welcomeBody(name) }
}

/** Every row of a new site, `provisioning`, as one `db.batch`: the site, its domain, its admin, its first page, its main menu and their counts. */
async function writeSite(
  db: Database,
  deps: AdminDeps,
  user: string,
  { slug, name, host }: NewSite,
): Promise<{ collection: string; id: string } | undefined> {
  const now = new Date()
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const page = await firstPage(deps, name)
  const items: CmsMenuItem[] = [
    { label: "Home", ...(page ? { entry: `${page.collection}/${page.id}` } : { url: "/" }) },
  ]
  const writeId = crypto.randomUUID()
  const entries = page ? 1 : 0
  const steps = [
    statement(
      (bind, dialect) =>
        `INSERT INTO cms_tenants (id, slug, name, plan, status, settings, created_at) VALUES (${bind(slug)}, ${bind(slug)}, ${bind(name)}, ${bind(deps.tenancy!.plan)}, 'provisioning', ${bindJson(bind, dialect, {})}, ${bind(now)})`,
    ),
    statement(
      (bind) =>
        `INSERT INTO cms_domains (host, tenant_id, verify_token, verified_at, is_primary) VALUES (${bind(host)}, ${bind(slug)}, ${bind(token)}, ${bind(now)}, 1)`,
    ),
    statement(
      (bind) =>
        `INSERT INTO cms_memberships (tenant_id, user_id, role, created_at) VALUES (${bind(slug)}, ${bind(user)}, 'admin', ${bind(now)})`,
    ),
    ...(page
      ? [
          statement(
            (bind, dialect) =>
              `INSERT INTO cms_entries (tenant_id, id, collection, locale, path, status, data, body, author, version, write_id, published_at, hidden, announced_version, created_at, updated_at) VALUES (${bind(slug)}, ${bind(page.id)}, ${bind(page.collection)}, '', '/', 'published', ${bindJson(bind, dialect, page.data)}, ${bindJson(bind, dialect, page.body)}, ${bind(user)}, 1, ${bind(writeId)}, ${bind(now)}, 0, 0, ${bind(now)}, ${bind(now)})`,
          ),
          ...records(slug, page.collection, page.id, writeId, "create", user, now),
        ]
      : []),
    statement(
      (bind, dialect) =>
        `INSERT INTO cms_menus (tenant_id, id, name, items, version, updated_at) VALUES (${bind(slug)}, 'main', 'main', ${bindJson(bind, dialect, items)}, 1, ${bind(now)})`,
    ),
    statement(
      (bind) =>
        `INSERT INTO cms_audit (tenant_id, id, at, user_id, action) VALUES (${bind(slug)}, ${bind(crypto.randomUUID())}, ${bind(now)}, ${bind(user)}, 'signup')`,
    ),
    statement(
      (bind) =>
        `INSERT INTO cms_usage (tenant_id, metric, value) VALUES (${bind(slug)}, 'entries', ${entries}), (${bind(slug)}, 'users', 1)`,
    ),
  ]
  await db.batch(steps.map((step) => db.run`${step}`))
  for (const [metric, value] of [["entries", entries] as const, ["users", 1] as const]) {
    const limit = deps.limits && limitIn(deps.limits, { id: slug, plan: deps.tenancy!.plan }, metric)
    if (limit !== undefined) await tellUsage({ tenant: slug, metric, value, limit }, 0)
  }
  return page && { collection: page.collection, id: page.id }
}

/** Who has the address of a new site: nobody, `user`, whose own signup made the site, `unfinished` or `active`, and who is still its admin, or another site. */
async function holderOf(
  db: Database,
  user: string,
  { slug, host }: NewSite,
): Promise<"nobody" | "unfinished" | "active" | "taken"> {
  const row = await db.first<{
    id: string
    status: string
    role: string | null
    made: string | null
  }>`select t.id, t.status, m.role, a.user_id as made from cms_tenants t
    left join cms_memberships m on m.tenant_id = t.id and m.user_id = ${user}
    left join cms_audit a on a.tenant_id = t.id and a.user_id = ${user} and a.action = 'signup'
    where t.id = ${slug} or t.slug = ${slug}`
  if (row) {
    if (row.id !== slug || row.role !== "admin" || row.made === null) return "taken"
    if (row.status === "provisioning") return "unfinished"
    return row.status === "active" ? "active" : "taken"
  }
  // what names a removed site by its id, a token, a session or a row of the app, would be the new one's
  if (await db.first`select id from cms_removed_tenants where id = ${slug}`) return "taken"
  const domain = await db.first`select host from cms_domains where host = ${host} and verified_at is not null`
  return domain ? "taken" : "nobody"
}

/**
 * Makes the site `slug` of `<slug>.<cms.tenancy.baseDomain>` with `user` as its admin: every row in one batch, then the status
 * `active`. A signup cut short between the two is finished by the same user's next one, or by `cms:due`; the next one of a site
 * that is active changes nothing. Resolves the address that signs the user in to the site's admin, and whether the site was
 * `made` or finished by this signup.
 */
export async function signUp(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  body: Record<string, unknown>,
): Promise<{ made: boolean; site: { tenant: string; url: string; notice?: string } }> {
  const { tenancy, admin } = deps
  if (tenancy!.isolation === "database") throw createError({ status: 501, message: NO_DATABASES })
  const site = newSite(body, tenancy!.baseDomain)
  await limit({ event, input: user, context: {}, next: async () => undefined })
  const db = deps.db()
  const taken = () => createError({ status: 409, message: `The address ${site.host} is taken` })
  let holder = await holderOf(db, user, site)
  if (holder === "taken") throw taken()
  let page: Awaited<ReturnType<typeof writeSite>>
  if (holder === "nobody")
    try {
      page = await writeSite(db, deps, user, site)
    } catch (error) {
      holder = await holderOf(db, user, site)
      if (holder === "nobody") throw error
      if (holder === "taken") throw taken()
    }
  const made = holder !== "active"
  if (made) await activateTenant(db, site.slug)
  if (page) await announced(deps, { tenant: site.slug, ...page, version: 1 })
  try {
    return { made, site: { tenant: site.slug, url: await deps.handoff!(event, site.slug) } }
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: site ${JSON.stringify(site.slug)} is made, but its admin is not signed in there`)
    const url = `https://${site.host}${urlOf(admin.baseURL, admin.path)}`
    const notice = `Your site is ready, but you could not be signed in there. Press "Create site" again, or sign in at ${url}`
    return { made, site: { tenant: site.slug, url, notice } }
  }
}
