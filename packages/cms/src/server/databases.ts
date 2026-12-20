import type { Database } from "@hamur/db"
import type { migrate, migrationStatus, Migration, RuntimeConnection } from "@hamur/db/server"
import { BASE_TENANT, DiagnosticError, listedTenantId } from "hamur/server/internal"
import { HAMUR_E7139 } from "../diagnostics/HAMUR_E7139.ts"
import type { CmsIsolation, CmsTenant } from "../types.ts"
import { removalBegan } from "./grace.ts"
import { statement, type Bind } from "./publish.ts"
import { isolationOf, noteIsolation, siteDatabase } from "./shared.ts"

/** Where the database of each site is: a SQLite file in `dir`, or a schema of the Postgres database at `url`. */
export type SiteTarget =
  | { kind: "file"; connector: "bun-sqlite" | "node-sqlite"; dir: string }
  | { kind: "schema"; url: Extract<RuntimeConnection, { connector: "bun-sql" }>["url"] }

export interface SiteDatabasesOptions {
  /** The database of `cms.connection`. */
  shared(): Database
  /** `openDatabase`. */
  open(name: string, connection: RuntimeConnection, options: { idleTimeout: number }): Database
  /** Unset on a preset that opens none. */
  target?: SiteTarget | undefined
  /** Whether a site may have a database of its own by the config, so one whose row was not read is refused. */
  isolated: boolean
  /** The CMS's migrations in the dialect of the target. */
  migrations(): Promise<readonly Migration[]>
  /** Whether a database behind the migrations gets them when its site is asked for, as `db.migrate` says for the shared one. */
  apply: boolean
  migrate: typeof migrate
  migrationStatus: typeof migrationStatus
  removeFile(path: string): Promise<void>
  log(): { error(error: unknown, message: string): void; error(message: string): void }
}

/** The sites a sweep asks for, and how it goes over them. */
export interface SiteSweep {
  /** The statuses of the sites; every one but `provisioning` by default. */
  status?: readonly CmsTenant["status"][]
  /** The id to go on after. */
  after?: string | undefined
  /** When no further site is started. */
  until?: number
  signal?: AbortSignal | undefined
  /** What failed for a site, as the log says it: `cms: <what> of site "a" failed`. */
  what: string
}

export interface SiteDatabases {
  /** The database of the rows of `tenant`; the shared one without it, and for a site kept by rows. */
  of(tenant?: string): Database
  /** `of` for a task: reads where the rows are and refuses a database that cannot be used now. */
  get(tenant: string): Promise<Database>
  /** Why the site of `tenant` cannot be served now, `undefined` when it can; the log has the reason. */
  problemOf(tenant: string): Promise<string | undefined>
  /** Makes the database of a new site and brings it to the last migration. */
  prepare(tenant: string): Promise<Database>
  /** Runs `run` on the database of one site, which is closed after it unless a request has it open. */
  use<R>(tenant: string, run: (db: Database) => Promise<R>): Promise<R>
  /** Runs `run` for every site with a database of its own, `CONCURRENCY` at a time. A failure is logged and stops no other. Resolves the id to go on after, `undefined` at the end. */
  each(sweep: SiteSweep, run: (db: Database, tenant: string) => Promise<void>): Promise<string | undefined>
  /** Deletes the database of a removed site. */
  remove(tenant: string): Promise<void>
}

/** A label of a host, which is a file name and, quoted, a schema on every system. */
const SITE_ID = /^[a-z0-9][a-z0-9-]{0,62}$/
/** How long the connection of a site stays open after its last query, in seconds. */
const IDLE = 60
/** The connections of one site to Postgres, whose server has them in common for every site. */
const POOL = 3
const CONCURRENCY = 4
const PAGE = 50
/** How long a database found unusable is not asked again, and how often the log says so. */
const ASKED_AGAIN = 5_000
const LOGGED_AGAIN = 60_000
/** How long a request may still hold the database it asked for, so no sweep closes it. */
const HELD = 3_600_000
/** How long a site waits for another process that migrates its database. */
const LOCK_TIMEOUT = 10_000

/** The error of a site whose own database cannot be used, which names no url and no password. */
export const unusable = (tenant: string, problem: string, cause?: unknown) =>
  new DiagnosticError(
    HAMUR_E7139,
    { tenant: JSON.stringify(tenant), problem },
    cause === undefined ? undefined : { cause },
  )

/** The schema of a site: `cms_<id>`, and for an id too long for that its upper case, which no other site has. */
export const schemaOf = (tenant: string): string => `"${tenant.length > 59 ? tenant.toUpperCase() : `cms_${tenant}`}"`

const isShared = (tenant: string) => tenant === BASE_TENANT || listedTenantId(tenant)

/** The connection of the database of `tenant`. */
export function siteConnection(target: SiteTarget | undefined, tenant: string): RuntimeConnection {
  if (!target) throw unusable(tenant, "this preset opens no database per site; build with the bun or the node preset")
  if (!SITE_ID.test(tenant)) throw unusable(tenant, "its id is no name of a file")
  return target.kind === "file"
    ? { connector: target.connector, path: `${target.dir.replace(/\/+$/, "")}/${tenant}.sqlite` }
    : { connector: "bun-sql", url: target.url, searchPath: schemaOf(tenant), max: POOL }
}

/** A page of the sites with a database of their own, by id. */
export function isolatedSites(
  shared: Database,
  after = "",
  statuses: readonly CmsTenant["status"][] = ["active", "suspended", "deleting"],
): Promise<Array<{ id: string; status: CmsTenant["status"]; deleted_at: unknown }>> {
  const listed = (bind: Bind) => statuses.map((status) => bind(status)).join(", ")
  return Promise.resolve(
    shared.sql<{ id: string; status: CmsTenant["status"]; deleted_at: unknown }>`${statement(
      (bind) =>
        `SELECT id, status, deleted_at FROM cms_tenants WHERE isolation = 'database' AND id > ${bind(after)} AND status IN (${listed(bind)}) ORDER BY id LIMIT ${PAGE}`,
    )}`,
  )
}

/**
 * The databases of the sites with `isolation: "database"`. A site's connection opens at its first query and closes `IDLE` seconds after
 * its last, so an instance holds those of the sites asked for lately and no others. Nothing here falls back to the shared database: a
 * site whose own cannot be used answers no rows.
 */
export function createSiteDatabases(options: SiteDatabasesOptions): SiteDatabases {
  const { shared, open, target, isolated, migrations, apply, migrate, migrationStatus, removeFile, log } = options
  const ready = new Set<string>()
  const held = new Map<string, { problem: string; until: number }>()
  const logged = new Map<string, number>()
  const checks = new Map<string, Promise<string | undefined>>()
  const asked = new Map<string, number>()
  const users = new Map<string, number>()

  const own = (tenant: string) =>
    siteDatabase(open(`cms:site:${tenant}`, siteConnection(target, tenant), { idleTimeout: IDLE }), shared())

  async function use<R>(tenant: string, run: (db: Database) => Promise<R>): Promise<R> {
    const db = own(tenant)
    users.set(tenant, (users.get(tenant) ?? 0) + 1)
    try {
      return await run(db)
    } finally {
      const left = users.get(tenant)! - 1
      if (left) users.set(tenant, left)
      else {
        users.delete(tenant)
        if (Date.now() - (asked.get(tenant) ?? 0) > HELD) {
          asked.delete(tenant)
          await db.close().catch(() => {})
        }
      }
    }
  }

  const check = (tenant: string) =>
    use(tenant, async (db): Promise<string | undefined> => {
      const files = await migrations()
      const pending = (await migrationStatus(db, files)).filter(({ state }) => state === "pending").length
      if (pending === files.length) return "it has no tables; restore it from a backup"
      if (pending && !apply)
        return `${pending} ${pending === 1 ? "migration is" : "migrations are"} not applied to it; run hamur cms migrate --all-tenants`
      if (pending) await migrate(db, files, { lockTimeout: LOCK_TIMEOUT })
      return undefined
    })

  async function checked(tenant: string): Promise<string | undefined> {
    let found: string | undefined
    let cause: unknown
    try {
      found = await check(tenant)
    } catch (error) {
      found = "it could not be opened or migrated"
      cause = error
    }
    if (found === undefined) {
      ready.add(tenant)
      held.delete(tenant)
      logged.delete(tenant)
      return undefined
    }
    const now = Date.now()
    held.set(tenant, { problem: found, until: now + ASKED_AGAIN })
    if (now - (logged.get(tenant) ?? 0) >= LOGGED_AGAIN) {
      logged.set(tenant, now)
      const { text } = unusable(tenant, found)
      if (cause === undefined) log().error(text)
      else log().error(cause, text)
    }
    return found
  }

  async function problem(tenant: string): Promise<string | undefined> {
    if (isShared(tenant) || isolationOf(tenant) !== "database" || ready.has(tenant)) return undefined
    const known = held.get(tenant)
    if (known && known.until > Date.now()) return known.problem
    let running = checks.get(tenant)
    if (!running) {
      running = checked(tenant).finally(() => checks.delete(tenant))
      checks.set(tenant, running)
    }
    return running
  }

  function of(tenant?: string): Database {
    if (tenant === undefined || isShared(tenant)) return shared()
    const isolation = isolationOf(tenant)
    if (isolation === undefined && isolated) throw unusable(tenant, "its row in cms_tenants was not read yet")
    if (isolation !== "database") return shared()
    asked.set(tenant, Date.now())
    return own(tenant)
  }

  return {
    of,
    async problemOf(tenant) {
      if (!isShared(tenant) && isolationOf(tenant) === "database") asked.set(tenant, Date.now())
      return problem(tenant)
    },
    use,
    async get(tenant) {
      if (isShared(tenant)) return shared()
      const row = await shared().first<{
        isolation: CmsIsolation
        deleted_at: unknown
      }>`SELECT isolation, deleted_at FROM cms_tenants WHERE id = ${tenant}`
      if (row) noteIsolation(tenant, row.isolation)
      if (row?.isolation !== "database" || (row.deleted_at !== null && removalBegan(row.deleted_at))) return shared()
      const db = of(tenant)
      const found = await problem(tenant)
      if (found !== undefined) throw unusable(tenant, found)
      return db
    },
    async prepare(tenant) {
      if (target?.kind === "schema") await shared().exec(`create schema if not exists ${schemaOf(tenant)}`)
      noteIsolation(tenant, "database")
      const db = of(tenant)
      await migrate(db, await migrations(), { lockTimeout: LOCK_TIMEOUT })
      ready.add(tenant)
      return db
    },
    async each({ status, after, until = Infinity, signal, what }, run) {
      let last = after
      for (;;) {
        const page = await isolatedSites(shared(), last, status)
        const sites = page.filter(({ deleted_at }) => deleted_at === null || !removalBegan(deleted_at))
        for (let at = 0; at < sites.length; at += CONCURRENCY) {
          if (signal?.aborted || Date.now() >= until) return last
          const some = sites.slice(at, at + CONCURRENCY)
          await Promise.all(
            some.map(async ({ id }) => {
              noteIsolation(id, "database")
              try {
                await use(id, async (db) => {
                  if ((await problem(id)) === undefined) await run(db, id)
                })
              } catch (error) {
                log().error(error, `cms: ${what} of site ${JSON.stringify(id)} failed; the other sites went on`)
              }
            }),
          )
          last = some.at(-1)!.id
        }
        if (page.length < PAGE) return undefined
        last = page.at(-1)!.id
      }
    },
    async remove(tenant) {
      ready.delete(tenant)
      const connection = siteConnection(target, tenant)
      await own(tenant).close()
      if (connection.connector === "bun-sql") return shared().exec(`drop schema if exists ${schemaOf(tenant)} cascade`)
      for (const end of ["", "-wal", "-shm"]) await removeFile(`${connection.path}${end}`)
    },
  }
}
