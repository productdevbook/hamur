import { watch, type FSWatcher } from "node:fs"
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { dirname, isAbsolute, join, relative, sep } from "node:path"
import {
  DiagnosticError,
  addTask,
  addTemplate,
  createResolver,
  slashPath,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import {
  checksumOf,
  compareIds,
  compareMigrations,
  labelOf,
  migrate,
  outputFileOf,
  withoutBom,
  type Migration,
} from "../runtime/migrate.ts"
import type { DbSetup, ResolvedDbOptions } from "../types.ts"
import { bindingKey, cloudflareId } from "./connections.ts"
import { devConnections, openDatabases } from "./databases.ts"
import { HAMUR_E5506 } from "../diagnostics/HAMUR_E5506.ts"
import { HAMUR_E5507 } from "../diagnostics/HAMUR_E5507.ts"
import { HAMUR_E5508 } from "../diagnostics/HAMUR_E5508.ts"
import { HAMUR_E5509 } from "../diagnostics/HAMUR_E5509.ts"
import { HAMUR_E5510 } from "../diagnostics/HAMUR_E5510.ts"
import { HAMUR_E5511 } from "../diagnostics/HAMUR_E5511.ts"

const NAME = /^(\d{4,})_([a-z0-9_]+)\.sql$/
/** The presets with a server start of their own. */
const STARTS = ["bun", "node"]

export interface MigrationDir {
  connection: string
  dir: string
  /** The module's name: its numbers are its own, so a file `0001_x.sql` of a module and the app's `0001_init.sql` both apply. */
  namespace?: string
}

export const shown = (rootDir: string, path: string) => {
  const from = relative(rootDir, path)
  return from.startsWith("..") || isAbsolute(from) ? path : slashPath(from)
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

async function readMigration(rootDir: string, dir: string, file: string, namespace?: string): Promise<Migration> {
  const match = NAME.exec(file)
  if (!match) throw new DiagnosticError(HAMUR_E5506, { shown: shown(rootDir, join(dir, file)) })
  const sql = withoutBom(await readFile(join(dir, file), "utf8"))
  return {
    id: match[1]!,
    ...(namespace === undefined ? {} : { namespace }),
    name: match[2]!,
    file,
    sql,
    checksum: await checksumOf(sql),
  }
}

/** The migrations of one directory in number order, recorded under `namespace`. */
export async function readMigrations(dir: string, namespace?: string): Promise<Migration[]> {
  const files = await sqlFiles(dir)
  return (await Promise.all(files.map((file) => readMigration(dir, dir, file, namespace)))).sort(compareMigrations)
}

/** Each connection's migrations in number order, or the build error of a bad name, a shared number or a file in two directories. */
export async function loadMigrations(
  hamur: HamurContext,
  options: ResolvedDbOptions,
): Promise<Record<string, Migration[]>> {
  const { rootDir } = hamur.options
  const byConnection: Record<string, Map<string, { migration: Migration; dir: string }>> = {}
  for (const connection of Object.keys(options.connections)) byConnection[connection] = new Map()
  for (const { connection, dir, namespace } of await migrationDirs(hamur, options)) {
    const found = byConnection[connection]
    if (!found) continue
    for (const file of (await sqlFiles(dir)).sort()) {
      const migration = await readMigration(rootDir, dir, file, namespace)
      const key = `${namespace ?? ""}/${file}`
      const other = found.get(key)
      if (other)
        throw new DiagnosticError(HAMUR_E5507, { file, first: shown(rootDir, other.dir), second: shown(rootDir, dir) })
      found.set(key, { dir, migration })
    }
  }
  const result: Record<string, Migration[]> = {}
  for (const [connection, found] of Object.entries(byConnection)) {
    const list = [...found.values()].map(({ migration }) => migration).sort(compareMigrations)
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1]!, list[i]!]
      if (a.namespace === b.namespace && compareIds(a.id, b.id) === 0)
        throw new DiagnosticError(HAMUR_E5508, { a: a.file, b: b.file, number: a.id })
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
        applied: (migration, ms) => log.info(`Applied ${labelOf(migration)} to "${name}" (${Math.round(ms)} ms)`),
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

/** What the build applies before its prerender: every connection's migrations with `migrate: "build"`, then each `dev` connection's. */
export async function applyBeforePrerender(hamur: HamurContext, options: ResolvedDbOptions): Promise<void> {
  if (options.migrate === "build") await applyAll(hamur, options)
  await applyDev(hamur, options)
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
  for (const [name, { binding }] of d1) {
    if (wrangler.d1_databases?.some((database) => database.binding === binding)) continue
    const id = cloudflareId(hamur, binding!)
    if (!id) continue
    const taken = bindingKey(wrangler as Record<string, unknown>, binding!)
    if (taken) throw new DiagnosticError(HAMUR_E5509, { name, binding: JSON.stringify(binding), taken })
    ;(wrangler.d1_databases ??= []).push({ binding, database_id: id })
  }
  for (const [name, { binding }] of d1) {
    const dir = join(outputDir, "migrations", name)
    await rm(dir, { recursive: true, force: true })
    const files = all[name] ?? []
    if (!files.length) continue
    await mkdir(dir, { recursive: true })
    for (const migration of files) await writeFile(join(dir, outputFileOf(migration)), migration.sql)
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
      throw new DiagnosticError(HAMUR_E5510, { d1 })
    }
    if (options.migrate === "start" && !STARTS.includes(preset)) {
      throw new DiagnosticError(HAMUR_E5511, { preset })
    }
    await loadMigrations(hamur, options)
  })
  if (!dev) hamur.hooks.hook("prerender:routes", () => applyBeforePrerender(hamur, options))
  if (!dev && preset === "cloudflare") hamur.hooks.hook("build:done", () => writeD1Migrations(hamur, options))
  if (dev && options.migrate !== false)
    applyChanges(hamur, options, async () => {
      const now = await current().catch(() => undefined)
      return now !== started
    })
}
