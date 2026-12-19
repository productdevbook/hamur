import type { Database } from "@hamur/db"
import { createError, rateLimit, useLogger, type HamurEvent } from "hamur/server"
import { BASE_TENANT, configuredHost, forgetTenantHosts, listedTenantId, toBase64Url } from "hamur/server/internal"
import type { AdminTenancy } from "../../types.ts"
import { dropPurge, notePurge, purgeSite } from "../cdn.ts"
import { domainOf, privateLabel, txtRecords } from "../dns.ts"
import { bindAs, bindJson, iso, statement, type Bind, type Dialect } from "../publish.ts"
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

const verifiedHosts = async (db: Database, tenant: string) =>
  (await domainRows(db, tenant)).filter(isVerified).map(({ host }) => host)

const readDomain = async (db: Database, tenant: string, host: string) => (await domainRows(db, tenant, host))[0]

async function ownDomain(db: Database, tenant: string, host: string): Promise<Row> {
  const row = await readDomain(db, tenant, host)
  if (!row) throw createError({ status: 404, message: `no domain ${JSON.stringify(host)} on this site` })
  return row
}

/** The audit row of a change of the domain `host`, written while `where` holds for its row; `user` is `null` when no member of the site made it. */
const note = (
  tenant: string,
  host: string,
  user: string | null,
  change: string,
  where: (bind: Bind, dialect: Dialect) => string,
) =>
  statement((bind, dialect) => {
    const columns = [
      "tenant_id",
      bindAs(bind, dialect, crypto.randomUUID(), "text"),
      bindAs(bind, dialect, new Date(), "timestamptz"),
      bindAs(bind, dialect, user, "text"),
      "'domain'",
      bindJson(bind, dialect, { host, change }),
    ]
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM cms_domains WHERE tenant_id = ${bind(tenant)} AND host = ${bind(host)} AND ${where(bind, dialect)}`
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

/** The site that has a domain verified, the token of its row and when it was verified, its other verified hosts and which of them is primary without the domain. */
interface Holder {
  tenant: string
  token: string
  /** `VERIFIED_AT` of the row. */
  verifiedAt: string
  hosts: string[]
  fallback: string | undefined
}

/** `verified_at` as text, which compares whole on every database; a `Date` would drop the microseconds of one Postgres wrote. */
const VERIFIED_AT = (dialect: Dialect) => `CAST(verified_at AS ${dialect === "mysql" ? "CHAR" : "TEXT"})`

async function holderOf(
  db: Database,
  { baseDomain }: AdminTenancy,
  tenant: string,
  host: string,
): Promise<Holder | undefined> {
  const row = await db.first<{
    tenant_id: string
    verify_token: string
    at: string
  }>`${statement(
    (bind, dialect) =>
      `SELECT tenant_id, verify_token, ${VERIFIED_AT(dialect)} AS at FROM cms_domains WHERE host = ${bind(host)} AND verified_at IS NOT NULL AND tenant_id <> ${bind(tenant)}`,
  )}`
  if (!row) return undefined
  const hosts = (await verifiedHosts(db, row.tenant_id)).filter((other) => other !== host)
  const fallback = hosts.find((other) => under(other, baseDomain)) ?? hosts[0]
  return { tenant: row.tenant_id, token: row.verify_token, verifiedAt: row.at, hosts, fallback }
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
 * the batch, so a row that changed meanwhile, the holder's when it lost the domain and verified it again included, or another site
 * that has the domain now, leaves everything as it is. Resolves whether `holder` lost the domain.
 */
async function giveDomain(
  db: Database,
  { host, tenant, token, user }: { host: string; tenant: string; token: string; user: string },
  holder: Holder | undefined,
): Promise<boolean> {
  const row = (bind: Bind, of: { tenant: string; token: string }, verified: boolean) =>
    `tenant_id = ${bind(of.tenant)} AND host = ${bind(host)} AND verify_token = ${bind(of.token)} AND verified_at IS ${verified ? "NOT NULL" : "NULL"}`
  const claimed = (bind: Bind) => some(row(bind, { tenant, token }, false))
  const free = (bind: Bind) => `NOT ${some(`host = ${bind(host)} AND verified_at IS NOT NULL`)}`
  const ofToken = (bind: Bind, value: string) => `verify_token = ${bind(value)}`
  const judged = (bind: Bind, dialect: Dialect, { verifiedAt }: Holder) =>
    `${VERIFIED_AT(dialect)} = ${bindAs(bind, dialect, verifiedAt, "text")}`
  const now = new Date()
  const lost =
    holder &&
    statement(
      (bind, dialect) =>
        `UPDATE cms_domains SET verified_at = NULL, lost_at = ${bind(now)}, is_primary = 0 WHERE ${row(bind, holder, true)} AND ${judged(bind, dialect, holder)} AND ${claimed(bind)}`,
    )
  const taken = holder
    ? [
        note(
          holder.tenant,
          host,
          null,
          "lost",
          (bind, dialect) => `${ofToken(bind, holder.token)} AND ${judged(bind, dialect, holder)} AND ${claimed(bind)}`,
        ),
        lost!,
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
  const results = await unlocked(() => db.batch(steps.map((step) => db.run`${step}`)))
  return lost !== undefined && results[steps.indexOf(lost)]!.changes > 0
}

/** Drops what this instance keeps of the verified domains `tenant` has now. The change is committed, so a read that fails is logged. */
async function forgetSite(event: HamurEvent, db: Database, tenant: string): Promise<void> {
  try {
    forgetTenantHosts(await verifiedHosts(db, tenant))
  } catch (error) {
    useLogger(event)
      .child({ name: "cms" })
      .error(
        error,
        `cms: the domains of site ${JSON.stringify(tenant)} could not be read after a change of its address`,
      )
  }
}

/**
 * Runs `write`, a batch that changes the primary domain, the domains or the status of `tenant`, and drops what this instance and the
 * CDN keep of the site. A `write` that rejects may have been committed, so it is dropped then too.
 */
export async function changeAddress<T>(
  event: HamurEvent,
  db: Database,
  tenant: string,
  write: () => Promise<T>,
): Promise<{ written: T; notice?: string }> {
  const before = await verifiedHosts(db, tenant)
  const noted = await notePurge(event, tenant)
  let written: T
  let notice: string | undefined
  try {
    written = await write()
  } finally {
    forgetTenantHosts(before)
    await forgetSite(event, db, tenant)
    notice = await purgeSite(event, tenant, noted)
  }
  return { written, ...noticed(notice) }
}

const noticed = (notice: string | undefined) => (notice === undefined ? {} : { notice })

/**
 * Verifies `host` when its TXT records hold the token of this site's row. A domain another site has verified is taken from it when its
 * record is gone from the same answer, and is a 409 while it stands. The holder is read before the resolver is asked: an answer judges
 * no site that verified the domain after it, again or for the first time. The rows are changed by the tokens judged, so one removed
 * and added again meanwhile is a 409, verified by another check or not.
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
  if (holder && found.includes(recordOf(host, holder.token).value))
    throw createError({
      status: 409,
      message: `${host} is the domain of another site, whose TXT record is still at ${name}; remove that record from the DNS, then check again`,
    })
  const noted = holder && (await notePurge(event, holder.tenant))
  let lost = false
  let failed: { error: unknown } | undefined
  try {
    lost = await giveDomain(db, { host, tenant, token, user }, holder)
  } catch (error) {
    failed = { error }
  }
  forgetTenantHosts([host, ...(holder?.hosts ?? [])])
  if (lost && holder!.fallback === undefined)
    useLogger()
      .child({ name: "cms" })
      .error(`cms: site ${JSON.stringify(holder!.tenant)} lost ${host}, its last verified domain, and has no address`)
  let notice: string | undefined
  // A batch that failed may have been committed
  if (holder && (lost || failed)) {
    await forgetSite(event, db, holder.tenant)
    notice = await purgeSite(event, holder.tenant, noted)
  } else await dropPurge(event, noted)
  const now = await ownDomain(db, tenant, host)
  if (now.verify_token !== token)
    throw createError({
      status: 409,
      message: `${host} was added to this site again during the check; add its new TXT record, then check again`,
    })
  if (isVerified(now)) return { ...domainOfRow(now, tenancy), ...noticed(notice) }
  const other = await holderOf(db, tenancy, tenant, host)
  if (failed && (!other || other.token === holder?.token)) throw failed.error
  throw createError({
    status: 409,
    message: `Another site verified ${host} during the check; check again`,
  })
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
  const { notice } = await changeAddress(event, db, tenant, () =>
    unlocked(() =>
      db.batch([
        db.run`${lockSite(tenant)}`,
        db.run`${clear}`,
        db.run`UPDATE cms_domains SET is_primary = 1 WHERE tenant_id = ${tenant} AND host = ${host} AND verified_at IS NOT NULL`,
        db.run`${note(tenant, host, user, "primary", () => "is_primary = 1")}`,
      ]),
    ),
  )
  return { ...domainOfRow(await verifiedRow(), tenancy), ...noticed(notice) }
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
  const {
    written: [, , removed],
    notice,
  } = await changeAddress(event, db, tenant, () =>
    unlocked(() =>
      db.batch([
        db.run`${lockSite(tenant)}`,
        db.run`${note(tenant, host, user, "remove", () => "is_primary = 0")}`,
        db.run`DELETE FROM cms_domains WHERE tenant_id = ${tenant} AND host = ${host} AND is_primary = 0`,
      ]),
    ),
  )
  if (removed.changes === 0) refuse(await ownDomain(db, tenant, host))
  return { host, ...noticed(notice) }
}
