import type { Database } from "@hamur/db"
import { createError, rateLimit, useLogger, type HamurEvent } from "hamur/server"
import { BASE_TENANT, configuredHost, forgetTenantHosts, listedTenantId, toBase64Url } from "hamur/server/internal"
import type { AdminTenancy } from "../../types.ts"
import { purgeSite } from "../cdn.ts"
import { txtRecords } from "../dns.ts"
import { domainOf, privateLabel } from "../domain-check.ts"
import { bindAs, bindJson, iso, statement, type Bind } from "../publish.ts"
import type { AdminDeps } from "./types.ts"

export const NO_RESOLVER = "Custom domains need cms.tenancy.dnsResolver in the app's config"

/** A domain of a site, as the settings page shows it. */
export interface AdminDomain {
  host: string
  verified: boolean
  primary: boolean
  /** The DNS record that verifies the domain and keeps it the site's; none for the site's first address. */
  record?: { name: string; type: "TXT"; value: string }
  /** When the domain went to another site, whose record was there while this site's was gone. */
  lostAt?: string
  /** What the CDN may go on serving after this change. */
  notice?: string
}

interface Row {
  host: string
  verify_token: string
  verified_at: unknown
  is_primary: number | string
  lost_at: unknown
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

const domainOfRow = (row: Row, { baseDomain }: AdminTenancy): AdminDomain => ({
  host: row.host,
  verified: isVerified(row),
  primary: Number(row.is_primary) === 1,
  ...(under(row.host, baseDomain) ? {} : { record: recordOf(row.host, row.verify_token) }),
  ...(row.lost_at === null ? {} : { lostAt: iso(row.lost_at)! }),
})

/** The rows of `tenant`, the primary one first, or the one of `host`. */
const domainRows = (db: Database, tenant: string, host?: string) =>
  db.sql<Row>`${statement(
    (bind) =>
      `SELECT host, verify_token, verified_at, lost_at, is_primary FROM cms_domains WHERE tenant_id = ${bind(tenant)}${host === undefined ? "" : ` AND host = ${bind(host)}`} ORDER BY is_primary DESC, host`,
  )}`

export async function listDomains(db: Database, tenancy: AdminTenancy, tenant: string): Promise<AdminDomain[]> {
  return (await domainRows(db, tenant)).map((row) => domainOfRow(row, tenancy))
}

const readDomain = async (db: Database, tenant: string, host: string) => (await domainRows(db, tenant, host))[0]

async function ownDomain(db: Database, tenant: string, host: string): Promise<Row> {
  const row = await readDomain(db, tenant, host)
  if (!row) throw createError({ status: 404, message: `no domain ${JSON.stringify(host)} on this site` })
  return row
}

/** The audit row of a change of the domain `host`, written while `where` holds for its row; `user` is `null` when no member of the site made it. */
const note = (tenant: string, host: string, user: string | null, change: string, where: (bind: Bind) => string) =>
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
  const label = privateLabel(host)
  // A service under such a name is private itself, and its resolver may know the others
  if (label !== undefined && privateLabel(tenancy.baseDomain) === undefined)
    throw createError({
      status: 422,
      message: `${host} can never be a public domain: .${label} is reserved; add a domain of your own`,
    })
  const exists = () => createError({ status: 409, message: `${host} is a domain of this site already` })
  const db = deps.db()
  if (await readDomain(db, tenant, host)) throw exists()
  await limit({ event, input: tenant, context: {}, next: async () => undefined })
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  try {
    await unlocked(() =>
      db.batch([
        db.run`INSERT INTO cms_domains (host, tenant_id, verify_token, is_primary) VALUES (${host}, ${tenant}, ${token}, 0)`,
        db.run`${note(tenant, host, user, "add", () => "verified_at IS NULL")}`,
      ]),
    )
  } catch (error) {
    throw (await readDomain(db, tenant, host)) ? exists() : error
  }
  return { host, verified: false, primary: false, record: recordOf(host, token) }
}

/** The TXT records of `name` now; a 502 when the resolver gives no definite answer. */
async function recordsAt(name: string, { tenancy, fetch: fetcher }: AdminDeps): Promise<string[]> {
  try {
    return await txtRecords(tenancy!.dnsResolver!, name, fetcher ?? ((url, init) => fetch(url, init)))
  } catch (error) {
    useLogger().child({ name: "cms" }).error(error, `cms: the TXT record of ${name} could not be read`)
    throw createError({
      status: 502,
      message: `The check could not be completed: the DNS resolver gave no answer for ${name}. Nothing changed; try again`,
    })
  }
}

/** The site that has a domain verified, the token of its row, its other verified hosts and which of them is primary without the domain. */
interface Holder {
  tenant: string
  token: string
  hosts: string[]
  fallback: string | undefined
}

async function holderOf(
  db: Database,
  { baseDomain }: AdminTenancy,
  tenant: string,
  host: string,
): Promise<Holder | undefined> {
  const row = await db.first<{
    tenant_id: string
    verify_token: string
  }>`SELECT tenant_id, verify_token FROM cms_domains WHERE host = ${host} AND verified_at IS NOT NULL AND tenant_id <> ${tenant}`
  if (!row) return undefined
  const hosts = (await domainRows(db, row.tenant_id))
    .filter((other) => other.host !== host && isVerified(other))
    .map((other) => other.host)
  const fallback = hosts.find((other) => under(other, baseDomain)) ?? hosts[0]
  return { tenant: row.tenant_id, token: row.verify_token, hosts, fallback }
}

const RETRIES = 4

/** Runs `batch` again after a deadlock the database broke, which rolled it back whole: SQLSTATE 40P01 or 40001, which `pg` gives in `code`, or MySQL's error 1213. */
export async function unlocked<T>(batch: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++)
    try {
      return await batch()
    } catch (error) {
      const { errno, sqlState, code } = Object(error) as { errno?: unknown; sqlState?: unknown; code?: unknown }
      const broken = [errno, sqlState, code].some((value) => ["40P01", "40001", "1213"].includes(String(value)))
      if (!broken || attempt >= RETRIES) throw error
    }
}

/** The first statement of a batch on the primary domain, which makes two of one site wait for each other. */
export const lockSite = (tenant: string) =>
  statement((bind) => `UPDATE cms_tenants SET status = status WHERE id = ${bind(tenant)}`)

/** Whether a row of `where` is there. MySQL reads the table an UPDATE changes only through a derived table it stores, which DISTINCT makes it do. */
const some = (where: string) => `EXISTS (SELECT 1 FROM (SELECT DISTINCT host FROM cms_domains WHERE ${where}) found)`

/**
 * Gives `host` to the row of `tenant` with `token` as one batch, after taking it from `holder`, whose record is gone: that site's row
 * is no longer verified, and a site without a primary domain then gets its fallback. Each statement asks again what was read before
 * the batch, so a row that changed meanwhile, or another site that has the domain now, leaves everything as it is.
 */
async function giveDomain(
  db: Database,
  { host, tenant, token, user }: { host: string; tenant: string; token: string; user: string },
  holder: Holder | undefined,
): Promise<void> {
  const row = (bind: Bind, of: { tenant: string; token: string }, verified: boolean) =>
    `tenant_id = ${bind(of.tenant)} AND host = ${bind(host)} AND verify_token = ${bind(of.token)} AND verified_at IS ${verified ? "NOT NULL" : "NULL"}`
  const claimed = (bind: Bind) => some(row(bind, { tenant, token }, false))
  const free = (bind: Bind) => `NOT ${some(`host = ${bind(host)} AND verified_at IS NOT NULL`)}`
  const ofToken = (bind: Bind, value: string) => `verify_token = ${bind(value)}`
  const now = new Date()
  const taken = holder
    ? [
        note(
          holder.tenant,
          host,
          null,
          "lost",
          (bind) => `${ofToken(bind, holder.token)} AND verified_at IS NOT NULL AND ${claimed(bind)}`,
        ),
        statement(
          (bind) =>
            `UPDATE cms_domains SET verified_at = NULL, lost_at = ${bind(now)}, is_primary = 0 WHERE ${row(bind, holder, true)} AND ${claimed(bind)}`,
        ),
        ...(holder.fallback === undefined
          ? []
          : [
              statement(
                (bind) =>
                  `UPDATE cms_domains SET is_primary = 1 WHERE tenant_id = ${bind(holder.tenant)} AND host = ${bind(holder.fallback!)} AND verified_at IS NOT NULL AND NOT ${some(`tenant_id = ${bind(holder.tenant)} AND is_primary = 1`)}`,
              ),
            ]),
      ]
    : []
  const steps = [
    ...[tenant, ...(holder ? [holder.tenant] : [])].sort().map(lockSite),
    statement((bind) => `UPDATE cms_domains SET host = host WHERE host = ${bind(host)}`),
    ...taken,
    note(tenant, host, user, "verify", (bind) => `${ofToken(bind, token)} AND verified_at IS NULL AND ${free(bind)}`),
    statement(
      (bind) =>
        `UPDATE cms_domains SET verified_at = ${bind(now)}, lost_at = NULL WHERE ${row(bind, { tenant, token }, false)} AND ${free(bind)}`,
    ),
  ]
  await unlocked(() => db.batch(steps.map((step) => db.run`${step}`)))
}

/** Drops what this instance keeps of a host that was verified, and what the CDN keeps of the site that lost it. */
async function domainMoved(event: HamurEvent, host: string, holder: Holder | undefined): Promise<string | undefined> {
  forgetTenantHosts([host, ...(holder?.hosts ?? [])])
  if (!holder) return undefined
  if (holder.fallback === undefined)
    useLogger()
      .child({ name: "cms" })
      .error(`cms: site ${JSON.stringify(holder.tenant)} lost ${host}, its last verified domain, and has no address`)
  return purgeSite(event, holder.tenant)
}

/** Drops what this instance and the CDN keep of `tenant`, whose primary domain or status changed or which removed `removed`. */
export async function addressChanged(
  event: HamurEvent,
  db: Database,
  tenant: string,
  removed: string[] = [],
): Promise<{ notice?: string }> {
  const hosts = (await domainRows(db, tenant)).filter(isVerified).map(({ host }) => host)
  forgetTenantHosts([...hosts, ...removed])
  return noticed(await purgeSite(event, tenant))
}

const noticed = (notice: string | undefined) => (notice === undefined ? {} : { notice })

/**
 * Verifies `host` when its TXT records hold the token of this site's row. A domain another site has verified is taken from it when its
 * record is gone from the same answer, and is a 409 while it stands. The holder is read before the resolver is asked: an answer judges
 * no site that verified the domain after it. The rows are changed by the tokens judged, so one removed and added again meanwhile
 * stays unverified.
 */
export async function checkDomain(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  user: string,
  host: string,
): Promise<AdminDomain> {
  const tenancy = deps.tenancy!
  if (tenancy.dnsResolver === undefined) throw createError({ status: 501, message: NO_RESOLVER })
  const db = deps.db()
  const row = await ownDomain(db, tenant, host)
  if (isVerified(row)) return domainOfRow(row, tenancy)
  await limit({ event, input: tenant, context: {}, next: async () => undefined })
  const token = row.verify_token
  const holder = await holderOf(db, tenancy, tenant, host)
  const { name, value } = recordOf(host, token)
  const found = await recordsAt(name, deps)
  if (!found.includes(value))
    throw createError({
      status: 409,
      message: `No TXT record "${value}" at ${name} yet; a change of DNS can take a while to show`,
    })
  const held = () =>
    createError({
      status: 409,
      message: `${host} is the domain of another site, whose TXT record is still at ${name}; remove that record from the DNS, then check again`,
    })
  if (holder && found.includes(recordOf(host, holder.token).value)) throw held()
  let failed: { error: unknown } | undefined
  try {
    await giveDomain(db, { host, tenant, token, user }, holder)
  } catch (error) {
    failed = { error }
  }
  const now = await ownDomain(db, tenant, host)
  if (isVerified(now)) return { ...domainOfRow(now, tenancy), ...noticed(await domainMoved(event, host, holder)) }
  if (now.verify_token === token) {
    const other = await holderOf(db, tenancy, tenant, host)
    if (failed && (!other || other.token === holder?.token)) throw failed.error
    throw held()
  }
  return domainOfRow(now, tenancy)
}

/** Makes the verified domain `host` the primary one, the origin of the site's `url`. */
export async function makePrimary(
  event: HamurEvent,
  db: Database,
  tenancy: AdminTenancy,
  tenant: string,
  user: string,
  host: string,
): Promise<AdminDomain> {
  const verifiedRow = async () => {
    const row = await ownDomain(db, tenant, host)
    if (isVerified(row)) return row
    throw createError({ status: 409, message: `${host} is not verified yet; check its TXT record first` })
  }
  const row = await verifiedRow()
  if (Number(row.is_primary) === 1) return domainOfRow(row, tenancy)
  const clear = statement(
    (bind) =>
      `UPDATE cms_domains SET is_primary = 0 WHERE tenant_id = ${bind(tenant)} AND ${some(`tenant_id = ${bind(tenant)} AND host = ${bind(host)} AND verified_at IS NOT NULL`)}`,
  )
  await unlocked(() =>
    db.batch([
      db.run`${lockSite(tenant)}`,
      db.run`${clear}`,
      db.run`UPDATE cms_domains SET is_primary = 1 WHERE tenant_id = ${tenant} AND host = ${host} AND verified_at IS NOT NULL`,
      db.run`${note(tenant, host, user, "primary", () => "is_primary = 1")}`,
    ]),
  )
  const now = await verifiedRow()
  return { ...domainOfRow(now, tenancy), ...(await addressChanged(event, db, tenant)) }
}

/** Removes `host` from `tenant`; the primary domain and the site's first address stay. Added again, it has a new token. */
export async function removeDomain(
  event: HamurEvent,
  db: Database,
  { baseDomain }: AdminTenancy,
  tenant: string,
  user: string,
  host: string,
): Promise<{ host: string; notice?: string }> {
  const refuse = (row: Row) => {
    if (Number(row.is_primary) === 1)
      throw createError({ status: 409, message: `${host} is the primary domain; make another one primary first` })
  }
  refuse(await ownDomain(db, tenant, host))
  if (under(host, baseDomain))
    throw createError({ status: 409, message: `${host} is the first address of this site and stays` })
  const [, , removed] = await unlocked(() =>
    db.batch([
      db.run`${lockSite(tenant)}`,
      db.run`${note(tenant, host, user, "remove", () => "is_primary = 0")}`,
      db.run`DELETE FROM cms_domains WHERE tenant_id = ${tenant} AND host = ${host} AND is_primary = 0`,
    ]),
  )
  if (removed.changes === 0) refuse(await ownDomain(db, tenant, host))
  return { host, ...(await addressChanged(event, db, tenant, [host])) }
}
