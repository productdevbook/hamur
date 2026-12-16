import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { isPlainObject } from "../shared/merge.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { ConfigError } from "./errors.ts"
import { configFilesRegistered, recordedFile } from "./config-file.ts"
import { importName, importSource } from "./imports.ts"
import type { ConfigContext, ConfigModule, HamurConfig } from "./types.ts"
import type { HamurModule, ModuleDefinition, ModuleUse } from "../kit/module.ts"

/** What a config file or a layer gives: the config object, or the function of the config context that returns it. */
export type ConfigSource = HamurConfig | ((context: ConfigContext) => HamurConfig | Promise<HamurConfig>)

const OWN = [fileURLToPath(import.meta.url), join(dirname(dirname(fileURLToPath(import.meta.url))), "kit", "module.ts")]
// Symbol.for, not a registry: a module or a layer made by a second copy of hamur is still recognised.
const MODULE = Symbol.for("hamur.module")
const CONFIG = Symbol.for("hamur.config")

interface Brand {
  file?: string | undefined
  source?: ConfigSource
}

const brandOf = (value: unknown, symbol: symbol): Brand | undefined =>
  typeof value === "function" ? (value as unknown as Record<symbol, Brand | undefined>)[symbol] : undefined

const brand = <M extends object>(module: M, symbol: symbol, value: Brand): M =>
  Object.defineProperty(module, symbol, { value: Object.freeze(value) })

/** The file of the first stack frame outside this file and `src/kit/module.ts`: where `defineModule` or `defineConfig` was called. */
function callerFile(): string | undefined {
  for (const line of (new Error().stack ?? "").split("\n").slice(1)) {
    const found = /\(?((?:(?:file:\/\/)?\/|[A-Za-z]:[\\/])[^()]*?):\d+:\d+\)?$/.exec(line.trim())?.[1]
    if (found === undefined) continue
    const file = found.startsWith("file:") ? fileURLToPath(found) : found
    if (!OWN.includes(file)) return file
  }
  return undefined
}

function callable<M extends object>(): M {
  const module = ((options?: Record<string, unknown>): ModuleUse =>
    Object.freeze({ "~use": module as unknown as HamurModule, options: options ?? {} })) as unknown as M
  return module
}

export function createModule(definition: ModuleDefinition<any, any>): HamurModule<any, any> {
  const file = callerFile()
  return brand(Object.assign(callable<HamurModule<any, any>>(), definition), MODULE, { file })
}

type UnknownKeys<F> = F extends (context: ConfigContext) => infer R
  ? R extends object
    ? Exclude<keyof R, keyof HamurConfig>
    : never
  : never

type KnownKeys<F> = [UnknownKeys<F>] extends [never]
  ? unknown
  : `${UnknownKeys<F> & string} is not a key of HamurConfig`

// F's constraint gives the returned object the contextual type HamurConfig; a key HamurConfig lacks makes the parameter a string that names it.
export function defineConfig<F extends (context: ConfigContext) => HamurConfig>(config: F & KnownKeys<F>): ConfigModule
export function defineConfig(config: (context: ConfigContext) => HamurConfig): ConfigModule {
  if (typeof config !== "function") throw new ConfigError("HAMUR_E0265", diagnostic("HAMUR_E0265", {}))
  // Without the plugin (Node, Vitest) the stack is all there is; with it, a config nothing default-exports must stay unrecorded.
  return brand(callable<ConfigModule>(), CONFIG, {
    file: configFilesRegistered() ? undefined : callerFile(),
    source: config,
  })
}

export const isModule = (value: unknown): value is HamurModule<any, any> => brandOf(value, MODULE) !== undefined

/** The object or function a `defineConfig` module was made from; `undefined` for any other value. */
export const configSource = (value: unknown): ConfigSource | undefined => brandOf(value, CONFIG)?.source

export const isUse = (value: unknown): value is ModuleUse =>
  isPlainObject(value) &&
  Object.hasOwn(value, "~use") &&
  (isModule(value["~use"]) || configSource(value["~use"]) !== undefined)

const configFile = (value: unknown): string | undefined => recordedFile(value) ?? brandOf(value, CONFIG)?.file

const definedFile = (value: unknown): string | undefined => brandOf(value, MODULE)?.file ?? configFile(value)

/**
 * The file a module or a config comes from: for a module the one `defineModule` was called in, else the one a config imported
 * it from; for a config the `hamur.config.*` file that default-exports it, as the loader plugin recorded it, else the file that
 * called `defineConfig` when the process has no plugin.
 */
export function moduleFile(value: unknown): string | undefined {
  if ((typeof value !== "object" || value === null) && typeof value !== "function") return undefined
  if (configSource(value) !== undefined) return configFile(value)
  return definedFile(value) ?? importSource(value)?.file
}

/** The files a module or a config may be exported from, for a build in another process to import it again. */
export function sourceFiles(value: unknown): string[] {
  if ((typeof value !== "object" || value === null) && typeof value !== "function") return []
  return [definedFile(value), importSource(value)?.file].filter((file): file is string => file !== undefined)
}

/** The name a module is shown by: `meta.name`, else the specifier of its import, else `(inline module)`. */
export function moduleLabel(module: unknown): string {
  const name = isModule(module) ? module.meta?.name : undefined
  return name ?? importSource(module)?.specifier ?? "(inline module)"
}

const CONFIG_FILE = /\/hamur\.config\.[cm]?[jt]s$/

/** The name a message calls a module or a config by: what an import of it binds, else its `meta.name`. */
export function callName(value: unknown): string {
  const specifier = importSource(value)?.specifier
  if (specifier !== undefined) return importName(specifier.replace(CONFIG_FILE, ""))
  const name = isModule(value) ? value.meta?.name : undefined
  return name !== undefined && /^[A-Za-z_$][\w$]*$/.test(name) ? name : "module"
}

/** What a string `use` entry is written as: the import of the file or package it names and its call. */
export function stringUse(value: string): { name: string; from: string } {
  const local = value.startsWith(".") || value.startsWith("/")
  const from = local && !/\.[cm]?[jt]sx?$/.test(value) ? `${value.replace(/\/+$/, "")}/hamur.config.ts` : value
  return { name: importName(value.replace(CONFIG_FILE, "")), from }
}
