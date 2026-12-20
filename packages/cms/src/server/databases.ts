import type { Database } from "@hamur/db"
import type { migrate, migrationStatus, Migration, RuntimeConnection } from "@hamur/db/server"
import { BASE_TENANT, DiagnosticError, listedTenantId } from "hamur/server/internal"
import { HAMUR_E7143 } from "../diagnostics/HAMUR_E7143.ts"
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
  fileExists(path: string): Promise<boolean>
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
  /** How long one site may hold up the others, in ms; what takes longer runs on with its database open. */
  wait?: number
  signal?: AbortSignal | undefined
  /** What failed for a site, as the log says it: `cms: <what> of site "a" failed`. */
  what: string
}

/** Keeps the database of a site open until `work` has settled. */
export type KeepOpen = (work: Promise<unknown>) => void

export interface SiteDatabases {
  /** The database of the rows of `tenant`; the shared one without it, and for a site kept by rows. */
  of(tenant?: string): Database
  /** `of` for a task: reads where the rows are and refuses a database that cannot be used now. */
  get(tenant: string): Promise<Database>
  /** Why the site of `tenant` cannot be served now, `undefined` when it can; the log has the reason. */
  problemOf(tenant: string): Promise<string | undefined>
  /** Whether a file or a schema stands where the database of a new site would be, so no signup may take its name. */
  isTaken(tenant: string): Promise<boolean>
  /** Makes the database of a new site, marked as that site's, and brings it to the last migration. Refuses one the CMS did not make for the site. */
  prepare(tenant: string): Promise<Database>
  /** Runs `run` on the database of one site, which is closed after it, and after the work it gives to `keep`, unless a request has it open. Refuses a database that is not there or not the site's. */
  use<R>(tenant: string, run: (db: Database, keep: KeepOpen) => Promise<R>): Promise<R>
  /** Runs `run` for every site with a database of its own, `CONCURRENCY` at a time. A failure is logged and stops no other. Resolves the id to go on after, `undefined` at the end. */
  each(
    sweep: SiteSweep,
    run: (db: Database, tenant: string, keep: KeepOpen) => Promise<void>,
  ): Promise<string | undefined>
  /** Deletes the database of a removed site; one without the site's mark is left, and the log names it. */
  remove(tenant: string): Promise<void>
}

/** A label of a host, which is a file name and, quoted, a schema on every system. */
const SITE_ID = /^[a-z0-9][a-z0-9-]{0,62}$/
/** How long the connection of a site stays open after its last query, in seconds. */
const IDLE = 60
/** How long a check of a database holds, in ms: less than `IDLE`, so what a connection opens again is checked before it is used. */
const CHECKED = 50_000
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
    HAMUR_E7143,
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

/** The table that says which site the CMS made a database for; what has none, or another's, is not used and not removed. */
const MARK = "_hamur_cms_site"

async function markOf(db: Database): Promise<string | undefined> {
  const found =
    db.dialect === "postgres"
      ? await db.first`select 1 as found where to_regclass('_hamur_cms_site') is not null`
      : await db.first`select 1 as found from sqlite_master where type = 'table' and name = '_hamur_cms_site'`
  return found && (await db.first<{ id: string }>`select id from _hamur_cms_site`)?.id
}

const isEmpty = async (db: Database): Promise<boolean> =>
  (db.dialect === "postgres"
    ? await db.first`select 1 as found from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = current_schema() limit 1`
    : await db.first`select 1 as found from sqlite_master limit 1`) === undefined

const notMade = (mark: string | undefined) =>
  mark === undefined ? "the CMS did not make it for this site" : `it is the database of site ${JSON.stringify(mark)}`

/** Why `db` is not the database the CMS made for `tenant`, `undefined` when it is. */
export async function markProblem(db: Database, tenant: string): Promise<string | undefined> {
  const mark = await markOf(db)
  if (mark === tenant) return undefined
  return mark === undefined && (await isEmpty(db)) ? "it has no tables; restore it from a backup" : notMade(mark)
}

const NO_FILE = "its file is not there; restore it from a backup"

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
  const { shared, open, target, isolated, migrations, apply, migrate, migrationStatus, fileExists, removeFile, log } =
    options
  const ready = new Map<string, number>()
  const held = new Map<string, { problem: string; until: number }>()
  const logged = new Map<string, number>()
  const checks = new Map<string, Promise<string | undefined>>()
  const asked = new Map<string, number>()
  const users = new Map<string, number>()

  const own = (tenant: string) =>
    siteDatabase(open(`cms:site:${tenant}`, siteConnection(target, tenant), { idleTimeout: IDLE }), shared())

  const isReady = (tenant: string) => (ready.get(tenant) ?? 0) > Date.now()
  const nowReady = (tenant: string) => void ready.set(tenant, Date.now() + CHECKED)

  async function close(tenant: string): Promise<void> {
    ready.delete(tenant)
    try {
      await own(tenant).close()
    } catch {
      // the server's drain closed it
    }
  }

  async function isMissing(tenant: string): Promise<boolean> {
    const connection = siteConnection(target, tenant)
    return connection.connector !== "bun-sql" && !(await fileExists(connection.path))
  }

  const enter = (tenant: string) => void users.set(tenant, (users.get(tenant) ?? 0) + 1)
  async function leave(tenant: string): Promise<void> {
    const left = users.get(tenant)! - 1
    if (left) return void users.set(tenant, left)
    users.delete(tenant)
    if (Date.now() - (asked.get(tenant) ?? 0) <= HELD) return
    asked.delete(tenant)
    await close(tenant)
  }

  async function lease<R>(tenant: string, run: (db: Database, keep: KeepOpen) => Promise<R>): Promise<R> {
    if (await isMissing(tenant)) throw unusable(tenant, NO_FILE)
    enter(tenant)
    try {
      return await run(own(tenant), (work) => {
        enter(tenant)
        void work.catch(() => {}).then(() => leave(tenant))
      })
    } finally {
      await leave(tenant)
    }
  }

  const check = (tenant: string) =>
    lease(tenant, async (db): Promise<string | undefined> => {
      const problem = await markProblem(db, tenant)
      if (problem !== undefined) return problem
      const files = await migrations()
      const states = (await migrationStatus(db, files)).map(({ state }) => state)
      const pending = states.filter((state) => state === "pending").length
      if (pending === files.length) return "it has no tables; restore it from a backup"
      if (pending && !apply)
        return `${pending} ${pending === 1 ? "migration is" : "migrations are"} not applied to it; run hamur cms migrate --all-tenants`
      // refuses a migration that was changed after it was applied, as it does for the shared database at the start
      if (pending || (apply && states.includes("changed"))) await migrate(db, files, { lockTimeout: LOCK_TIMEOUT })
      return undefined
    })

  async function checked(tenant: string): Promise<string | undefined> {
    let found: string | undefined
    let cause: unknown
    try {
      found = (await isMissing(tenant)) ? NO_FILE : await check(tenant)
    } catch (error) {
      found = "it could not be opened or migrated"
      cause = error
    }
    if (found === undefined) {
      nowReady(tenant)
      held.delete(tenant)
      logged.delete(tenant)
      return undefined
    }
    // what is put in its place is read by a new connection only
    await close(tenant)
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
    if (isShared(tenant) || isolationOf(tenant) !== "database" || isReady(tenant)) return undefined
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

  async function isTaken(tenant: string): Promise<boolean> {
    const connection = siteConnection(target, tenant)
    if (connection.connector !== "bun-sql") return fileExists(connection.path)
    const schema = schemaOf(tenant).slice(1, -1)
    return (await shared().first`select 1 as found from pg_namespace where nspname = ${schema}`) !== undefined
  }

  function keepUnmarked(tenant: string, where: string, mark: string | undefined, cause?: unknown): void {
    const why = cause === undefined ? notMade(mark) : "it could not be read"
    const line = `cms: the database of the removed site ${JSON.stringify(tenant)} is left in ${where}: ${why}; delete it yourself if it was the site's`
    if (cause === undefined) log().error(line)
    else log().error(cause, line)
  }

  return {
    of,
    async problemOf(tenant) {
      if (!isShared(tenant) && isolationOf(tenant) === "database") asked.set(tenant, Date.now())
      return problem(tenant)
    },
    use: (tenant, run) =>
      lease(tenant, async (db, keep) => {
        const found = await markProblem(db, tenant)
        if (found !== undefined) throw unusable(tenant, found)
        return run(db, keep)
      }),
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
    isTaken,
    async prepare(tenant) {
      siteConnection(target, tenant)
      if (target!.kind === "schema" && !(await isTaken(tenant))) {
        const schema = schemaOf(tenant)
        try {
          // one implicit transaction, so no schema is without its mark
          await shared().exec(
            `create schema ${schema}; create table ${schema}.${MARK} as select '${tenant}'::text as id`,
          )
        } catch (error) {
          if (!(await isTaken(tenant))) throw error
        }
      }
      noteIsolation(tenant, "database")
      const db = of(tenant)
      let mark = await markOf(db)
      if (mark === undefined && target!.kind === "file" && (await isEmpty(db))) {
        await db.exec(`create table if not exists ${MARK} as select '${tenant}' as id`)
        mark = await markOf(db)
      }
      if (mark !== tenant) {
        await close(tenant)
        throw unusable(tenant, notMade(mark))
      }
      await migrate(db, await migrations(), { lockTimeout: LOCK_TIMEOUT })
      nowReady(tenant)
      return db
    },
    async each({ status, after, until = Infinity, wait, signal, what }, run) {
      const visit = async (id: string): Promise<void> => {
        noteIsolation(id, "database")
        try {
          if (await isMissing(id)) return void (await problem(id))
          await lease(id, async (db, keep) => {
            if ((await problem(id)) === undefined) await run(db, id, keep)
          })
        } catch (error) {
          log().error(error, `cms: ${what} of site ${JSON.stringify(id)} failed; the other sites went on`)
        }
      }
      const visited = (id: string): Promise<void> => {
        if (wait === undefined) return visit(id)
        const { promise, resolve } = Promise.withResolvers<void>()
        const timer = setTimeout(() => {
          log().error(
            `cms: ${what} of site ${JSON.stringify(id)} is not done after ${wait / 1000} s; the other sites go on`,
          )
          resolve()
        }, wait)
        return Promise.race([visit(id), promise]).finally(() => clearTimeout(timer))
      }
      let last = after
      for (;;) {
        const page = await isolatedSites(shared(), last, status)
        const sites = page.filter(({ deleted_at }) => deleted_at === null || !removalBegan(deleted_at))
        for (let at = 0; at < sites.length; at += CONCURRENCY) {
          if (signal?.aborted || Date.now() >= until) return last
          const some = sites.slice(at, at + CONCURRENCY)
          await Promise.all(some.map(({ id }) => visited(id)))
          last = some.at(-1)!.id
        }
        if (page.length < PAGE) return undefined
        last = page.at(-1)!.id
      }
    },
    async remove(tenant) {
      const connection = siteConnection(target, tenant)
      const taken = await isTaken(tenant)
      if (connection.connector === "bun-sql") {
        await close(tenant)
        if (!taken) return
        const schema = schemaOf(tenant)
        const table = `${schema}.${MARK}`
        const marked = await shared().first`select 1 as found where to_regclass(${table}) is not null`
        const row = marked && (await shared().first<{ id: string }>`${statement(() => `select id from ${table}`)}`)
        if (row?.id !== tenant) return keepUnmarked(tenant, `the schema ${schema}`, row?.id)
        return shared().exec(`drop schema if exists ${schema} cascade`)
      }
      if (taken) {
        let mark: string | undefined
        let cause: unknown
        try {
          mark = await markOf(own(tenant))
        } catch (error) {
          cause = error
        }
        await close(tenant)
        if (mark !== tenant) return keepUnmarked(tenant, connection.path, mark, cause)
      } else await close(tenant)
      for (const end of ["", "-wal", "-shm"]) await removeFile(`${connection.path}${end}`)
    },
  }
}
