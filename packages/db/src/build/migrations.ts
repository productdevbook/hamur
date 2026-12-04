import { watch, type FSWatcher } from "node:fs"
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { DiagnosticError, addTask, addTemplate, createResolver, useLogger, type HamurContext } from "hamur/kit"
import { checksumOf, compareIds, migrate, withoutBom, type Migration } from "../runtime/migrate.ts"
import type { DbSetup, ResolvedDbOptions } from "../types.ts"
import { bindingKey, cloudflareId } from "./connections.ts"
import { devConnections, openDatabases } from "./databases.ts"

const NAME = /^(\d{4,})_([a-z0-9_]+)\.sql$/
/** The presets with a server start of their own. */
const STARTS = ["bun", "node"]

export interface MigrationDir {
  connection: string
  dir: string
}

export const shown = (rootDir: string, path: string) => {
  const from = relative(rootDir, path)
  return from.startsWith("..") || isAbsolute(from) ? path : from
}

/** The app's and each layer's `server/db/migrations` (`default` at its top, another connection in its own folder), then the modules' (`db:migrations:dirs`). */
export async function migrationDirs(hamur: HamurContext, options: ResolvedDbOptions): Promise<MigrationDir[]> {
  const roots = [hamur.options.serverDir, ...hamur.options.layers.map((layer) => layer.serverDir)].map((dir) =>
    join(dir, "db", "migrations"),
  )
  const dirs: MigrationDir[] = []
  for (const root of roots) {
    for (const connection of Object.keys(options.connections))
      dirs.push({ connection, dir: connection === "default" ? root : join(root, connection) })
  }
  await hamur.hooks.callHook("db:migrations:dirs", dirs)
  return dirs
}

async function sqlFiles(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    return entries.filter((entry) => entry.isFile() && entry.name.endsWith(".sql")).map((entry) => entry.name)
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT" || (error as { code?: string }).code === "ENOTDIR") return []
    throw error
  }
}

/** Each connection's migrations in number order, or the build error of a bad name, a shared number or a file in two directories. */
export async function loadMigrations(
  hamur: HamurContext,
  options: ResolvedDbOptions,
): Promise<Record<string, Migration[]>> {
  const { rootDir } = hamur.options
  const byConnection: Record<string, Map<string, { migration: Migration; dir: string }>> = {}
  for (const connection of Object.keys(options.connections)) byConnection[connection] = new Map()
  for (const { connection, dir } of await migrationDirs(hamur, options)) {
    const found = byConnection[connection]
    if (!found) continue
    for (const file of (await sqlFiles(dir)).sort()) {
      const match = NAME.exec(file)
      if (!match)
        throw new DiagnosticError(
          "HAMUR_E5506",
          `${shown(rootDir, join(dir, file))}: a migration is named <number>_<name>.sql (0001_init.sql)`,
        )
      const other = found.get(file)
      if (other)
        throw new DiagnosticError(
          "HAMUR_E5507",
          `Migration ${file} is in both ${shown(rootDir, other.dir)} and ${shown(rootDir, dir)}`,
        )
      const sql = withoutBom(await readFile(join(dir, file), "utf8"))
      found.set(file, {
        dir,
        migration: { id: match[1]!, name: match[2]!, file, sql, checksum: await checksumOf(sql) },
      })
    }
  }
  const result: Record<string, Migration[]> = {}
  for (const [connection, found] of Object.entries(byConnection)) {
    const list = [...found.values()]
      .map(({ migration }) => migration)
      .sort((a, b) => compareIds(a.id, b.id) || a.file.localeCompare(b.file))
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1]!, list[i]!]
      if (compareIds(a.id, b.id) === 0)
        throw new DiagnosticError("HAMUR_E5508", `Migrations ${a.file} and ${b.file} share the number ${a.id}`)
    }
    result[connection] = list
  }
  return result
}

/** Applies every connection's pending migrations through connections the build opens itself, logging each file. */
export async function applyAll(
  hamur: HamurContext,
  options: ResolvedDbOptions,
  names: string[] = notD1(options),
): Promise<void> {
  const all = await loadMigrations(hamur, options)
  const log = useLogger("hamur")
  const databases = openDatabases(hamur, options)
  try {
    for (const name of names) {
      const applied = await migrate(databases.use(name), all[name] ?? [], {
        warn: (message) => log.warn(message),
        applied: (migration, ms) =>
          log.info(`Applied ${migration.id}_${migration.name} to "${name}" (${Math.round(ms)} ms)`),
      })
      if (applied.length) log.info(`${applied.length} migration${applied.length === 1 ? "" : "s"} applied to "${name}"`)
    }
  } finally {
    await databases.close()
  }
}

/** Before the prerender, each `dev` connection's file gets its connection's migrations, `migrate` setting aside: it is a local database the prerender reads. */
async function applyDev(hamur: HamurContext, options: ResolvedDbOptions): Promise<void> {
  const devs = devConnections(options.connections)
  const all = await loadMigrations(hamur, options)
  const names = Object.keys(devs).filter((name) => all[name]?.length)
  if (names.length) await applyAll(hamur, { ...options, connections: { ...options.connections, ...devs } }, names)
}

/** The connections whose migrations Hamur applies; wrangler applies a d1 connection's. */
export const notD1 = (options: ResolvedDbOptions): string[] =>
  Object.keys(options.connections).filter((name) => options.connections[name]!.connector !== "d1")

/**
 * Each d1 connection's files in `.output/migrations/<connection>/`, and `migrations_dir` on its `d1_databases` entry of
 * `.output/wrangler.json` when the app's entry has none, for `wrangler d1 migrations apply`. A binding the app's config does not declare
 * gets its entry from a known id.
 */
async function writeD1Migrations(hamur: HamurContext, options: ResolvedDbOptions): Promise<void> {
  const d1 = Object.entries(options.connections).filter(([, connection]) => connection.connector === "d1")
  if (!d1.length) return
  const { outputDir } = hamur.options
  const all = await loadMigrations(hamur, options)
  const wranglerFile = join(outputDir, "wrangler.json")
  const wrangler = JSON.parse(await readFile(wranglerFile, "utf8")) as { d1_databases?: Array<Record<string, unknown>> }
  for (const database of wrangler.d1_databases ?? []) {
    const own = database.migrations_dir
    // The preset copies the app's entry as it is, but wrangler reads its paths against .output/wrangler.json.
    if (typeof own === "string" && !isAbsolute(own))
      database.migrations_dir = relative(outputDir, resolve(hamur.options.rootDir, own)).split(sep).join("/")
  }
  for (const [name, { binding }] of d1) {
    if (wrangler.d1_databases?.some((database) => database.binding === binding)) continue
    const id = cloudflareId(hamur, binding!)
    if (!id) continue
    const taken = bindingKey(wrangler as Record<string, unknown>, binding!)
    if (taken)
      throw new DiagnosticError(
        "HAMUR_E5509",
        `db.connections.${name}.binding ${JSON.stringify(binding)} is already the ${taken} binding of the app's wrangler config; set db.connections.${name}.binding to another name`,
      )
    ;(wrangler.d1_databases ??= []).push({ binding, database_id: id })
  }
  for (const [name, { binding }] of d1) {
    const dir = join(outputDir, "migrations", name)
    await rm(dir, { recursive: true, force: true })
    const files = all[name] ?? []
    if (!files.length) continue
    await mkdir(dir, { recursive: true })
    for (const migration of files) await writeFile(join(dir, migration.file), migration.sql)
    const entry = wrangler.d1_databases?.find((database) => database.binding === binding)
    if (entry && entry.migrations_dir === undefined) entry.migrations_dir = `migrations/${name}`
  }
  await writeFile(wranglerFile, `${JSON.stringify(wrangler, null, 2)}\n`)
}

/**
 * Under `hamur dev`, a migration file added or changed while it runs is applied at once; an error is logged, the server
 * keeps running. `stale` answers whether the files differ from those the server's start applied.
 */
function applyChanges(hamur: HamurContext, options: ResolvedDbOptions, stale: () => Promise<boolean>): void {
  const log = useLogger("hamur")
  const watchers: FSWatcher[] = []
  let closed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let running = Promise.resolve()
  const changed = () => {
    clearTimeout(timer)
    if (closed) return
    timer = setTimeout(() => {
      running = running
        .then(() => applyAll(hamur, options))
        .catch((error: unknown) => log.error(error instanceof Error ? error.message : String(error)))
    }, 100)
  }
  const dirs = async () => new Set((await migrationDirs(hamur, options)).map((entry) => entry.dir))

  hamur.hooks.hook("dev:change", async ({ file }) => {
    if (file.endsWith(".sql") && (await dirs()).has(dirname(file))) changed()
  })
  hamur.hooks.hook("dev:ready", async () => {
    // `dev:change` covers the server directories; a module's directory may be in node_modules, which it leaves out.
    const serverDirs = [hamur.options.serverDir, ...hamur.options.layers.map((layer) => layer.serverDir)]
    for (const dir of await dirs()) {
      if (closed || serverDirs.some((root) => dir.startsWith(root + sep))) continue
      try {
        const watcher = watch(dir, (_event, file) => {
          if (typeof file === "string" && file.endsWith(".sql")) changed()
        })
        watcher.on("error", () => watcher.close())
        watchers.push(watcher)
      } catch {
        // A directory that does not exist has nothing to watch.
      }
    }
    if (await stale()) changed()
  })
  hamur.hooks.hook("close", () => {
    closed = true
    clearTimeout(timer)
    for (const watcher of watchers) watcher.close()
  })
}

/**
 * `#hamur/db/migrations` (every connection's files, for the task `db:migrate`, and `apply` for the server's own run under
 * `hamur dev` and at a built server's start with `migrate: "start"`), the task, the start check, the build's run, the dev watcher.
 */
export const setupMigrations: DbSetup = (options, hamur) => {
  const { dev, preset } = hamur.options
  const atStart = options.migrate !== false && (dev || options.migrate === "start")
  const current = async () => {
    const all = await loadMigrations(hamur, options)
    return JSON.stringify(Object.fromEntries(notD1(options).map((name) => [name, all[name] ?? []])))
  }
  let started: string | undefined
  addTemplate({
    filename: "db/migrations",
    getContents: async () => {
      started = await current()
      return `export const apply = ${atStart};\nexport const migrations = ${started};\n`
    },
  })
  addTask({ name: "db:migrate", file: createResolver(import.meta.url).resolve("../server/task.ts") })

  hamur.hooks.hook("build:before", async () => {
    const d1 = Object.keys(options.connections).find((name) => options.connections[name]!.connector === "d1")
    if (d1 !== undefined && (options.migrate === "build" || options.migrate === "start")) {
      throw new DiagnosticError(
        "HAMUR_E5510",
        `db.connections.${d1} uses d1, whose migrations wrangler applies; build writes them to .output/migrations/${d1}`,
      )
    }
    if (options.migrate === "start" && !STARTS.includes(preset)) {
      throw new DiagnosticError(
        "HAMUR_E5511",
        `db.migrate "start" needs a server start, which the "${preset}" preset has not; use "build" or run hamur db migrate --prod in the deploy step`,
      )
    }
    await loadMigrations(hamur, options)
  })
  if (!dev && options.migrate === "build") hamur.hooks.hook("prerender:routes", () => applyAll(hamur, options))
  if (!dev) hamur.hooks.hook("prerender:routes", () => applyDev(hamur, options))
  if (!dev && preset === "cloudflare") hamur.hooks.hook("build:done", () => writeD1Migrations(hamur, options))
  if (dev && options.migrate !== false)
    applyChanges(hamur, options, async () => {
      const now = await current().catch(() => undefined)
      return now !== started
    })
}
