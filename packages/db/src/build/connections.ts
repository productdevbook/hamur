import { join } from "node:path"
import {
  DiagnosticError,
  addServer,
  addTemplate,
  createResolver,
  diagnostic,
  runsOn,
  runtimeName,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import { CONNECTORS } from "../options.ts"
import { dbStorage } from "../storage/define.ts"
import type { DbStorageOptions } from "../storage/driver.ts"
import type { Databases } from "../runtime/registry.ts"
import { RUNTIME_CONNECTORS } from "../runtime/opened.ts"
import { asBun, clientFile, clientLoaders, devConnections, LOADERS } from "./databases.ts"
import type { DbSetup, ResolvedConnection } from "../types.ts"
import { HAMUR_E5512 } from "../diagnostics/HAMUR_E5512.ts"
import { HAMUR_E5513 } from "../diagnostics/HAMUR_E5513.ts"
import { HAMUR_E5514 } from "../diagnostics/HAMUR_E5514.ts"
import { HAMUR_E5515 } from "../diagnostics/HAMUR_E5515.ts"
import { HAMUR_E5516 } from "../diagnostics/HAMUR_E5516.ts"
import { HAMUR_E5517 } from "../diagnostics/HAMUR_E5517.ts"
import { HAMUR_W5520 } from "../diagnostics/HAMUR_W5520.ts"
import { HAMUR_E5580 } from "../diagnostics/HAMUR_E5580.ts"
import { HAMUR_E5581 } from "../diagnostics/HAMUR_E5581.ts"
import { HAMUR_E5585 } from "../diagnostics/HAMUR_E5585.ts"

const together = (errors: readonly DiagnosticError[]): DiagnosticError =>
  errors.length === 1
    ? errors[0]!
    : new DiagnosticError(HAMUR_E5585, { count: errors.length, lines: errors.map((error) => error.text).join("\n") })

const SERVER = "@hamur/db/server"
const PRERENDER_CONNECTIONS = "__HAMUR_DB_PRERENDER__"
const BUN_DATABASE = {
  connector: "bun-sqlite",
  dialect: "sqlite",
  path: ".data/db.sqlite",
} as const satisfies ResolvedConnection
/** The preset's own database when `db.connections` has no `default`; under `hamur dev` it is `bun-sqlite`. */
const PRESET_DATABASES: Record<string, ResolvedConnection> = {
  bun: BUN_DATABASE,
  static: BUN_DATABASE,
  node: { connector: "node-sqlite", dialect: "sqlite", path: ".data/db.sqlite" },
  cloudflare: { connector: "d1", dialect: "sqlite", binding: "DB" },
}
const NO_KEPT_FILES = ["vercel", "netlify"]
const WRANGLER_FILES = ["wrangler.json", "wrangler.jsonc"]

function hasPassword(url: string): boolean {
  try {
    return new URL(url).password !== ""
  } catch {
    return false
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * The `d1_databases[].binding` names of the app's wrangler config, with `cloudflare.env`'s block over the top level as the preset
 * writes it, and the preset's errors for a file that does not parse or an env it does not have.
 */
async function declaredD1Bindings(rootDir: string, env: string | undefined): Promise<string[]> {
  let config: Record<string, unknown> = {}
  for (const name of WRANGLER_FILES) {
    const file = Bun.file(join(rootDir, name))
    if (!(await file.exists())) continue
    let parsed: unknown
    try {
      parsed = Bun.JSONC.parse(await file.text())
    } catch (error) {
      throw new DiagnosticError(HAMUR_E5512, { name, error: error instanceof Error ? error.message : String(error) })
    }
    if (!isObject(parsed)) throw new DiagnosticError(HAMUR_E5513, { name })
    config = parsed
    break
  }
  const envs = isObject(config.env) ? config.env : {}
  if (env !== undefined && !(Object.hasOwn(envs, env) && isObject(envs[env]))) {
    throw new DiagnosticError(HAMUR_E5514, {
      env: JSON.stringify(env),
      envs: Object.keys(envs).sort().join(", ") || "none",
    })
  }
  const chosen = env !== undefined ? { ...config, ...(envs[env] as Record<string, unknown>) } : config
  const databases = Array.isArray(chosen.d1_databases) ? chosen.d1_databases : []
  return databases.flatMap((database) =>
    isObject(database) && typeof database.binding === "string" ? [database.binding] : [],
  )
}

const idVariable = (binding: string): string => `HAMUR_CF_${binding.toUpperCase().replace(/[^A-Z0-9_]/g, "_")}_ID`

/** `cloudflare.bindings.<NAME>.id`, else env `HAMUR_CF_<NAME>_ID` with the name upper-cased and each character outside `A-Z0-9_` turned into `_`. */
export const cloudflareId = (hamur: HamurContext, binding: string): string | undefined =>
  hamur.options.cloudflare.bindings?.[binding]?.id || process.env[idVariable(binding)] || undefined

/** The top-level key of the finalized `.output/wrangler.json` that names `name` as a binding (`binding`, a durable object's `name`, a `vars` key), as `bindingKey` of the preset finds it. */
export function bindingKey(config: Record<string, unknown>, name: string): string | undefined {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value)
  const names = (value: unknown, inDurableObjects: boolean): boolean => {
    if (Array.isArray(value)) return value.some((item) => names(item, inDurableObjects))
    if (!isRecord(value)) return false
    if (value.binding === name || (inDurableObjects && value.name === name)) return true
    return Object.values(value).some((item) => names(item, inDurableObjects))
  }
  for (const [key, value] of Object.entries(config)) {
    if (key === "env") continue
    if (key === "vars" ? isRecord(value) && Object.hasOwn(value, name) : names(value, key === "durable_objects"))
      return key
  }
  return undefined
}

const withoutDev = ({ dev: _, ...connection }: ResolvedConnection): ResolvedConnection => connection

/** The preset's own `default`, each connection's `dev` under `hamur dev` and in the prerender, `node-sqlite` as `bun-sqlite` under `hamur dev`, the connector and binding checks, the import guard, `#hamur/db/connections` and the close plugin. */
export const setupConnections: DbSetup = (options, hamur) => {
  const { preset, dev } = hamur.options
  const { connections } = options
  const presetDatabase = dev ? BUN_DATABASE : PRESET_DATABASES[runtimeName(preset) === "static" ? "static" : preset]
  if (!connections.default && presetDatabase) connections.default = { ...presetDatabase }
  if (dev) {
    for (const [name, connection] of Object.entries(connections))
      connections[name] = asBun(connection.dev ?? connection)
  }
  const served = Object.fromEntries(
    Object.entries(connections).map(([name, connection]) => [name, withoutDev(connection)]),
  )

  const { rootDir } = hamur.options
  const missing = Object.entries(connections)
    .flatMap(([name, { client, dev: own }]) => [
      [`db.connections.${name}`, client] as const,
      [`db.connections.${name}.dev`, own?.client] as const,
    ])
    .flatMap(([at, client]) =>
      client !== undefined && !clientFile(rootDir, client)
        ? [new DiagnosticError(HAMUR_E5515, { client: JSON.stringify(client), at })]
        : [],
    )
  if (missing.length) throw together(missing)
  const clients = Object.fromEntries(
    Object.entries(served).flatMap(([name, { client }]) =>
      client === undefined ? [] : [[name, clientFile(rootDir, client)!]],
    ),
  )

  for (const [name, connection] of Object.entries(connections)) {
    if (typeof connection.url === "string" && hasPassword(connection.url))
      useLogger("hamur").warn(diagnostic(HAMUR_W5520, { name }))
  }

  const protection = hamur.options.build.importProtection
  const client = (protection.client ??= {})
  ;(client.deny ??= []).push(SERVER)

  const r = createResolver(import.meta.url)
  const used = [...new Set(Object.values(served).map((connection) => connection.connector))]
  const openPresets = Object.fromEntries(
    RUNTIME_CONNECTORS.map((connector) => [connector, CONNECTORS[connector].presets]),
  )
  // Under hamur dev every one runs on Bun, node-sqlite as bun-sqlite on the same file.
  const openable = RUNTIME_CONNECTORS.filter((connector) => dev || runsOn(CONNECTORS[connector].presets, preset))
  const openFile = (connector: string) => (dev && connector === "node-sqlite" ? "bun-sqlite" : connector)
  const openableModule = (importPath: (file: string) => string): string =>
    `export const openable = { preset: ${JSON.stringify(preset)}, presets: ${JSON.stringify(openPresets)}, connectors: { ${openable
      .map(
        (connector) =>
          `${JSON.stringify(connector)}: () => import(${JSON.stringify(importPath(r.resolve(`../connectors/${openFile(connector)}.ts`)))})`,
      )
      .join(", ")} } };\n`
  addTemplate({
    filename: "db/connections",
    getContents: (_hamur, module) =>
      `export const connections = ${JSON.stringify(served)};\nexport const connectors = {\n${used
        .map(
          (connector) =>
            `  ${JSON.stringify(connector)}: () => import(${JSON.stringify(module.importPath(r.resolve(`../connectors/${connector}.ts`)))}),`,
        )
        .join("\n")}\n};\nexport const clients = {\n${Object.entries(clients)
        .map(([name, file]) => `  ${JSON.stringify(name)}: () => import(${JSON.stringify(module.importPath(file))}),`)
        .join("\n")}\n};\n${openableModule((file) => module.importPath(file))}`,
  })
  addServer(r.resolve(dev ? "../server/door-dev.ts" : "../server/door.ts"))
  // setup, not build:before, which hamur dev never calls
  const unknown: DiagnosticError[] = []
  const driver = dbStorage({}).driver
  for (const [mount, config] of Object.entries(hamur.options.storage)) {
    if (config.driver !== driver) continue
    const connection = (config.options as DbStorageOptions).connection ?? "default"
    if (typeof connection !== "string" || !Object.hasOwn(connections, connection)) {
      unknown.push(new DiagnosticError(HAMUR_E5516, { mount, connection: JSON.stringify(connection) }))
    }
  }
  if (unknown.length) throw together(unknown)

  // The prerender runs the built server in this process; its dev connections are handed over here so the bundle holds neither them nor their connectors.
  if (!dev) {
    const opened: Pick<Databases, "close">[] = []
    hamur.hooks.hook("prerender:routes", () => {
      const overrides = devConnections(connections)
      const scope = globalThis as Record<string, unknown>
      if (Object.keys(overrides).length)
        scope[PRERENDER_CONNECTIONS] = {
          connections: overrides,
          loaders: LOADERS,
          clients: clientLoaders(hamur, overrides),
          opened,
        }
      else delete scope[PRERENDER_CONNECTIONS]
    })
    hamur.hooks.hook("build:done", async () => {
      delete (globalThis as Record<string, unknown>)[PRERENDER_CONNECTIONS]
      await Promise.all(opened.splice(0).map((databases) => databases.close()))
    })
  }

  hamur.hooks.hook("build:before", async () => {
    const problems: DiagnosticError[] = []
    if (!connections.default && NO_KEPT_FILES.includes(preset)) {
      problems.push(new DiagnosticError(HAMUR_E5580, { preset }))
    }
    for (const [name, connection] of Object.entries(dev ? {} : connections)) {
      const { presets } = CONNECTORS[connection.connector]
      if (!runsOn(presets, preset)) {
        problems.push(
          new DiagnosticError(HAMUR_E5517, {
            name,
            connector: connection.connector,
            preset,
            presets: presets.join(", "),
          }),
        )
      }
    }
    const d1 = Object.entries(connections).filter(
      ([, connection]) => !dev && connection.connector === "d1" && preset === "cloudflare",
    )
    if (d1.length) {
      const declared = await declaredD1Bindings(hamur.options.rootDir, hamur.options.cloudflare.env)
      for (const [name, { binding }] of d1) {
        if (!declared.includes(binding!) && !cloudflareId(hamur, binding!)) {
          problems.push(new DiagnosticError(HAMUR_E5581, { name, binding: binding! }))
        }
      }
    }
    if (problems.length) throw together(problems)
  })
}
