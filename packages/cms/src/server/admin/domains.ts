import type { Database } from "@hamur/db"
import { createError, rateLimit, useLogger, type HamurEvent } from "hamur/server"
import { BASE_TENANT, configuredHost, listedTenantId, toBase64Url } from "hamur/server/internal"
import type { AdminTenancy } from "../../types.ts"
import { hasTxtRecord } from "../dns.ts"
import { domainOf } from "../domain-check.ts"
import { bindAs, bindJson, statement, type Bind } from "../publish.ts"
import type { AdminDeps } from "./types.ts"

export const NO_RESOLVER = "Custom domains need cms.tenancy.dnsResolver in the app's config"

/** A domain of a site, as the settings page shows it. */
export interface AdminDomain {
  host: string
  verified: boolean
  primary: boolean
  /** The DNS record that verifies the domain; none once it is verified. */
  record?: { name: string; type: "TXT"; value: string }
}

interface Row {
  host: string
  verify_token: string
  verified_at: unknown
  is_primary: number | string
}

/** Whether the request's site has domains of its own: not the base site's and not those `site.tenants` lists. */
export function hasDomains(event: HamurEvent, { tenancy, tenant }: AdminDeps): boolean {
  const id = tenant(event)
  return tenancy !== undefined && id !== BASE_TENANT && !listedTenantId(id)
}

const recordOf = (host: string, token: string) => ({
  name: `_hamur.${host}`,
  type: "TXT" as const,
  value: `hamur-verify=${token}`,
})

const isVerified = ({ verified_at }: Row) => verified_at !== null && verified_at !== undefined

const domainOfRow = (row: Row): AdminDomain => ({
  host: row.host,
  verified: isVerified(row),
  primary: Number(row.is_primary) === 1,
  ...(isVerified(row) ? {} : { record: recordOf(row.host, row.verify_token) }),
})

export async function listDomains(db: Database, tenant: string): Promise<AdminDomain[]> {
  const rows =
    await db.sql<Row>`SELECT host, verify_token, verified_at, is_primary FROM cms_domains WHERE tenant_id = ${tenant} ORDER BY is_primary DESC, host`
  return rows.map(domainOfRow)
}

const readDomain = (db: Database, tenant: string, host: string) =>
  db.first<Row>`SELECT host, verify_token, verified_at, is_primary FROM cms_domains WHERE tenant_id = ${tenant} AND host = ${host}`

async function ownDomain(db: Database, tenant: string, host: string): Promise<Row> {
  const row = await readDomain(db, tenant, host)
  if (!row) throw createError({ status: 404, message: `no domain ${JSON.stringify(host)} on this site` })
  return row
}

/** The audit row of a change of the domain `host`, written while `where` holds for its row. */
const note = (tenant: string, host: string, user: string, change: string, where: (bind: Bind) => string) =>
  statement((bind, dialect) => {
    const columns = [
      "tenant_id",
      bindAs(bind, dialect, crypto.randomUUID(), "text"),
      bindAs(bind, dialect, new Date(), "timestamptz"),
      bindAs(bind, dialect, user, "text"),
      "'domain'",
      bindJson(bind, dialect, { host, change }),
    ]
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM cms_domains WHERE tenant_id = ${bind(tenant)} AND host = ${bind(host)} AND ${where(bind)}`
  })

/** Whether `host` is `name` or below it. */
const under = (host: string, name: string) => host === name || host.endsWith(`.${name}`)

/** Whether the service has `host` itself: the base domain or a host of the base site, one below either, or one `site.tenants` lists. */
function isServices(host: string, { baseDomain }: AdminTenancy): boolean {
  if (under(host, baseDomain) || configuredHost(host) !== undefined) return true
  const labels = host.split(".")
  return labels.some((_, at) => configuredHost(labels.slice(at).join(".")) === "base")
}

/** One site's new domains and its questions to the resolver, together. */
const limit = rateLimit({ limit: 10, window: 60, key: ({ input }) => `cms-domains:${String(input)}` })

/**
 * Adds `host` to `tenant`, not verified, with a token of its own. Other sites may have added it too: the one whose record is found
 * has it, so nobody keeps a domain from its owner by adding it first.
 */
export async function addDomain(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  user: string,
  value: unknown,
): Promise<AdminDomain> {
  const tenancy = deps.tenancy!
  if (tenancy.dnsResolver === undefined) throw createError({ status: 501, message: NO_RESOLVER })
  const host = domainOf(value)
  if (host === undefined || `_hamur.${host}`.length > 253)
    throw createError({
      status: 422,
      message: `host must be a domain such as "www.example.com" (got ${JSON.stringify(value) ?? String(value)})`,
    })
  if (isServices(host, tenancy))
    throw createError({ status: 422, message: `${host} is an address of this service; add a domain of your own` })
  const exists = () => createError({ status: 409, message: `${host} is a domain of this site already` })
  const db = deps.db()
  if (await readDomain(db, tenant, host)) throw exists()
  await limit({ event, input: tenant, context: {}, next: async () => undefined })
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  try {
    await db.batch([
      db.run`INSERT INTO cms_domains (host, tenant_id, verify_token, is_primary) VALUES (${host}, ${tenant}, ${token}, 0)`,
      db.run`${note(tenant, host, user, "add", () => "verified_at IS NULL")}`,
    ])
  } catch (error) {
    throw (await readDomain(db, tenant, host)) ? exists() : error
  }
  return { host, verified: false, primary: false, record: recordOf(host, token) }
}

/**
 * Verifies `host` when its TXT record holds the token of this site's row. The row is changed by that token, so one removed and added
 * again meanwhile stays unverified. A domain verified for another site is a 409 until that site removes it.
 */
export async function checkDomain(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  user: string,
  host: string,
): Promise<AdminDomain> {
  const resolver = deps.tenancy!.dnsResolver
  if (resolver === undefined) throw createError({ status: 501, message: NO_RESOLVER })
  const db = deps.db()
  const row = await ownDomain(db, tenant, host)
  if (isVerified(row)) return domainOfRow(row)
  await limit({ event, input: tenant, context: {}, next: async () => undefined })
  const { name, value } = recordOf(host, row.verify_token)
  let found: boolean
  try {
    found = await hasTxtRecord(resolver, name, value, deps.fetch ?? ((url, init) => fetch(url, init)))
  } catch (error) {
    useLogger().child({ name: "cms" }).error(error, `cms: the TXT record of ${name} could not be read`)
    throw createError({ status: 502, message: `The DNS resolver gave no answer for ${name}; try again` })
  }
  if (!found)
    throw createError({
      status: 409,
      message: `No TXT record "${value}" at ${name} yet; a change of DNS can take a while to show`,
    })
  const otherSite = async () =>
    (await db.first`SELECT host FROM cms_domains WHERE host = ${host} AND verified_at IS NOT NULL AND tenant_id <> ${tenant}`)
      ? createError({ status: 409, message: `${host} is the domain of another site; it has to be removed there first` })
      : undefined
  const taken = await otherSite()
  if (taken) throw taken
  const token = (bind: Bind) => `verify_token = ${bind(row.verify_token)}`
  try {
    await db.batch([
      db.run`${note(tenant, host, user, "verify", (bind) => `${token(bind)} AND verified_at IS NULL`)}`,
      db.run`UPDATE cms_domains SET verified_at = ${new Date()} WHERE tenant_id = ${tenant} AND host = ${host} AND verify_token = ${row.verify_token} AND verified_at IS NULL`,
    ])
  } catch (error) {
    throw (await otherSite()) ?? error
  }
  return domainOfRow(await ownDomain(db, tenant, host))
}

/** The first statement of a batch on the primary domain, which makes two of one site wait for each other. */
const lockSite = (tenant: string) =>
  statement((bind) => `UPDATE cms_tenants SET status = status WHERE id = ${bind(tenant)}`)

/** Makes the verified domain `host` the primary one, the origin of the site's `url`. */
export async function makePrimary(db: Database, tenant: string, user: string, host: string): Promise<AdminDomain> {
  const unverified = (row: Row) =>
    isVerified(row)
      ? undefined
      : createError({ status: 409, message: `${host} is not verified yet; check its TXT record first` })
  const row = await ownDomain(db, tenant, host)
  const refused = unverified(row)
  if (refused) throw refused
  if (Number(row.is_primary) === 1) return domainOfRow(row)
  // MySQL reads the table an UPDATE changes only through a derived table it stores, which DISTINCT makes it do.
  const clear = statement(
    (bind) =>
      `UPDATE cms_domains SET is_primary = 0 WHERE tenant_id = ${bind(tenant)} AND EXISTS (SELECT 1 FROM (SELECT DISTINCT host FROM cms_domains WHERE tenant_id = ${bind(tenant)} AND host = ${bind(host)} AND verified_at IS NOT NULL) target)`,
  )
  await db.batch([
    db.run`${lockSite(tenant)}`,
    db.run`${clear}`,
    db.run`UPDATE cms_domains SET is_primary = 1 WHERE tenant_id = ${tenant} AND host = ${host} AND verified_at IS NOT NULL`,
    db.run`${note(tenant, host, user, "primary", () => "is_primary = 1")}`,
  ])
  return domainOfRow(await ownDomain(db, tenant, host))
}

/** Removes `host` from `tenant`; the primary domain and the site's first address stay. Added again, it has a new token. */
export async function removeDomain(
  db: Database,
  { baseDomain }: AdminTenancy,
  tenant: string,
  user: string,
  host: string,
): Promise<{ host: string }> {
  const refuse = (row: Row) => {
    if (Number(row.is_primary) === 1)
      throw createError({ status: 409, message: `${host} is the primary domain; make another one primary first` })
  }
  refuse(await ownDomain(db, tenant, host))
  if (under(host, baseDomain))
    throw createError({ status: 409, message: `${host} is the first address of this site and stays` })
  const [, , removed] = await db.batch([
    db.run`${lockSite(tenant)}`,
    db.run`${note(tenant, host, user, "remove", () => "is_primary = 0")}`,
    db.run`DELETE FROM cms_domains WHERE tenant_id = ${tenant} AND host = ${host} AND is_primary = 0`,
  ])
  if (removed.changes === 0) refuse(await ownDomain(db, tenant, host))
  return { host }
}
