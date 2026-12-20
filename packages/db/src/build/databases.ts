import { rm } from "node:fs/promises"
import { join, relative, resolve } from "node:path"
import { DiagnosticError, readEnvValues, slashPath, type HamurContext } from "hamur/kit"
import { createOpenedDatabases, type OpenedDatabases } from "../runtime/opened.ts"
import { createDatabases, type ClientLoaders, type ConnectorLoaders, type Databases } from "../runtime/registry.ts"
import type { ResolvedConnection, ResolvedDbOptions } from "../types.ts"
import { HAMUR_E5518 } from "../diagnostics/HAMUR_E5518.ts"

export const LOADERS = {
  "bun-sql": () => import("../connectors/bun-sql.ts"),
  "bun-sqlite": () => import("../connectors/bun-sqlite.ts"),
  // The build runs on Bun, where node-sqlite is bun-sqlite on the same file.
  "node-sqlite": () => import("../connectors/bun-sqlite.ts"),
  d1: () => import("../connectors/d1.ts"),
  client: () => import("../connectors/client.ts"),
} satisfies Record<ResolvedConnection["connector"], ConnectorLoaders[string]>

/** A `client` file, relative to `rootDir`, as the bundler finds it; `undefined` when nothing is there. */
export function clientFile(rootDir: string, client: string): string | undefined {
  try {
    return Bun.resolveSync(resolve(rootDir, client), rootDir)
  } catch {
    return undefined
  }
}

const bundles = new WeakMap<HamurContext, Map<string, Promise<unknown>>>()
let bundleCount = 0

/**
 * A client file as the server bundle runs it: built with the build's virtual modules (`#hamur/env/private`, and
 * `#hamur/db/connections` behind `@hamur/db/server`) and the app's build plugins, then imported. Once per file and build context.
 */
function importClient(hamur: HamurContext, file: string): Promise<unknown> {
  const own = bundles.get(hamur) ?? new Map<string, Promise<unknown>>()
  bundles.set(hamur, own)
  const known = own.get(file)
  if (known) return known
  const loading = (async () => {
    const outdir = join(hamur.options.buildDir, "db", "client", `${process.pid}-${++bundleCount}`)
    try {
      const result = await Bun.build({
        entrypoints: [file],
        outdir,
        target: "bun",
        format: "esm",
        plugins: [hamur.vfs.plugin("server"), ...hamur.options.build.plugins],
        define: {
          "import.meta.dev": String(hamur.options.dev),
          "import.meta.server": "true",
          "import.meta.client": "false",
        },
        throw: false,
      })
      if (!result.success) {
        throw new DiagnosticError(HAMUR_E5518, {
          relative: slashPath(relative(hamur.options.rootDir, file)),
          result: result.logs
            .filter((log) => log.level === "error")
            .map((log) => log.message)
            .join("\n"),
        })
      }
      const entry = result.outputs.find((output) => output.kind === "entry-point")!
      return await import(entry.path)
    } finally {
      await rm(outdir, { recursive: true, force: true })
    }
  })()
  loading.catch(() => own.delete(file))
  own.set(file, loading)
  return loading
}

/** The client file of each `client` connection, for the build's own process (`hamur db`, the migration runs, the prerender's `dev`). */
export function clientLoaders(hamur: HamurContext, connections: Record<string, ResolvedConnection>): ClientLoaders {
  return Object.fromEntries(
    Object.entries(connections).flatMap(([name, { client }]) => {
      const file = client === undefined ? undefined : clientFile(hamur.options.rootDir, client)
      return file ? [[name, () => importClient(hamur, file)]] : []
    }),
  )
}

/** An `app/env.ts` value as the build process reads it, validated once, from its own environment. */
function buildEnv(hamur: HamurContext): (name: string) => Promise<unknown> {
  let values: Promise<Record<string, unknown>> | undefined
  return async (name) => (await (values ??= readEnvValues(hamur)))[name]
}

/** The build runs on Bun, where node-sqlite is bun-sqlite on the same file. */
export const asBun = (connection: ResolvedConnection): ResolvedConnection =>
  connection.connector === "node-sqlite" ? { ...connection, connector: "bun-sqlite" } : connection

/** The `dev` connection of every connection that has one, as the build's Bun process runs it. */
export function devConnections(connections: Record<string, ResolvedConnection>): Record<string, ResolvedConnection> {
  return Object.fromEntries(Object.entries(connections).flatMap(([name, { dev }]) => (dev ? [[name, asBun(dev)]] : [])))
}

/** The connections opened by the build process itself (`hamur db`, `db.migrate: "build"`, the dev watcher), not the server's. */
export function openDatabases(hamur: HamurContext, options: ResolvedDbOptions): Databases {
  return createDatabases(options.connections, LOADERS, buildEnv(hamur), clientLoaders(hamur, options.connections))
}

/** What `openDatabase` opens, for a command: every connector of a `RuntimeConnection` on the build's Bun process. */
export function openedDatabases(hamur: HamurContext): OpenedDatabases {
  const connectors = {
    "bun-sql": LOADERS["bun-sql"],
    "bun-sqlite": LOADERS["bun-sqlite"],
    "node-sqlite": LOADERS["node-sqlite"],
  }
  const presets = { "bun-sql": ["bun"], "bun-sqlite": ["bun"], "node-sqlite": ["node"] }
  return createOpenedDatabases({ preset: "bun", presets, connectors }, buildEnv(hamur), () => false)
}
