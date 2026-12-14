import { isAbsolute, resolve } from "node:path"
import { NAME_PATTERN } from "./name.ts"
import type { IconDefaults, IconOptions } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { HAMUR_E5901 } from "./diagnostics/HAMUR_E5901.ts"

const OPTION_KEYS = [
  "provider",
  "iconifyApiEndpoint",
  "fallbackToApi",
  "fetchTimeout",
  "serverBundle",
  "clientBundle",
  "customCollections",
  "cssLayer",
  "cssSelectorPrefix",
  "cssWherePseudo",
  "cssClasses",
  "size",
  "class",
  "mode",
  "aliases",
]
const CLIENT_BUNDLE_KEYS = ["icons", "scan", "sizeLimitKb"]
const CUSTOM_KEYS = ["prefix", "dir", "recursive"]
const PROVIDERS = ["server", "iconify", "none"] as const
const SELECTOR_PREFIX = /^[a-z_][a-z0-9_-]*$/i
/** Presets that serve files only, with no endpoint to ask. */
export const FILE_PRESETS = new Set(["static", "cloudflare-static"])

export interface ResolvedIconOptions {
  provider: "server" | "iconify" | "none"
  iconifyApiEndpoint: string
  fallbackToApi: boolean
  fetchTimeout: number
  /** The Iconify JSON file of each collection of the icon server bundle, by prefix. */
  installed: Record<string, string>
  clientBundle: { icons: string[]; scan: boolean | { include: string[]; exclude: string[] }; sizeLimitKb: number }
  /** `dir` absolute. */
  customCollections: Array<{ prefix: string; dir: string; recursive: boolean }>
  cssLayer?: string
  cssSelectorPrefix: string
  cssWherePseudo: boolean
  cssClasses: boolean
}

export interface OptionsContext {
  rootDir: string
  /** The roots of the app's layers, in priority order. */
  layerRoots?: string[]
  preset: string
  exists(path: string): boolean
  /** The prefixes of the `@iconify-json/<prefix>` packages the app's `package.json` lists. */
  listed: string[]
  /** The Iconify JSON file of `prefix`: `@iconify-json/<prefix>/icons.json`, or with `full` also `@iconify/json/json/<prefix>.json`. */
  locate(prefix: string, full: boolean): string | undefined
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  isObject(value) && Object.getPrototypeOf(value) === Object.prototype && !isEnvRef(value)
const shown = (value: unknown): string =>
  typeof value === "function" ? "a function" : (JSON.stringify(value) ?? String(value))
const isPositiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E5901, { text: message })
}

function checkKeys(input: Record<string, unknown>, allowed: string[], at: string): void {
  for (const key of Object.keys(input))
    if (!allowed.includes(key)) fail(`${at}.${key} is not an option; use ${allowed.join(", ")}`)
}

function checkBoolean(value: unknown, at: string): boolean {
  if (typeof value !== "boolean") fail(`${at} must be a boolean (got ${shown(value)})`)
  return value
}

function checkPositive(value: unknown, at: string): number {
  if (!isPositiveInteger(value)) fail(`${at} must be a positive integer (got ${shown(value)})`)
  return value
}

function resolveEndpoint(value: unknown): string {
  let url: URL | undefined
  try {
    url = typeof value === "string" ? new URL(value) : undefined
  } catch {}
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:"))
    fail(`icon.iconifyApiEndpoint must be an http or https URL (got ${shown(value)})`)
  return (value as string).replace(/\/+$/, "")
}

function resolveServerBundle(value: unknown, ctx: OptionsContext): Record<string, string> {
  const installed: Record<string, string> = {}
  if (value === false) return installed
  if (value === "local") {
    for (const prefix of ctx.listed) {
      const file = ctx.locate(prefix, false)
      if (file) installed[prefix] = file
    }
    return installed
  }
  const collections = isObject(value) ? value.collections : undefined
  if (
    !isObject(value) ||
    Object.keys(value).some((key) => key !== "collections") ||
    !Array.isArray(collections) ||
    collections.some((entry) => typeof entry !== "string")
  ) {
    fail(`icon.serverBundle must be "local", false or { collections: string[] } (got ${shown(value)})`)
  }
  for (const [index, prefix] of (collections as string[]).entries()) {
    const file = NAME_PATTERN.test(prefix) ? ctx.locate(prefix, true) : undefined
    if (!file)
      fail(
        `icon.serverBundle.collections[${index}] ${shown(prefix)} is not installed; add @iconify-json/${prefix} to the app's dependencies`,
      )
    installed[prefix] = file
  }
  return installed
}

function resolveClientBundle(value: unknown): ResolvedIconOptions["clientBundle"] {
  const out: ResolvedIconOptions["clientBundle"] = { icons: [], scan: true, sizeLimitKb: 256 }
  if (value === undefined) return out
  if (!isObject(value)) fail(`icon.clientBundle must be an object (got ${shown(value)})`)
  checkKeys(value, CLIENT_BUNDLE_KEYS, "icon.clientBundle")
  if (value.icons !== undefined) {
    if (!Array.isArray(value.icons))
      fail(`icon.clientBundle.icons must be an array of "prefix:name" (got ${shown(value.icons)})`)
    for (const [index, icon] of value.icons.entries()) {
      const [prefix, name, more] = typeof icon === "string" ? icon.split(":") : []
      if (more !== undefined || !NAME_PATTERN.test(prefix ?? "") || !NAME_PATTERN.test(name ?? ""))
        fail(`icon.clientBundle.icons[${index}] ${shown(icon)} must be "prefix:name" (got ${shown(icon)})`)
    }
    out.icons = [...(value.icons as string[])]
  }
  if (value.scan !== undefined) {
    const scan = value.scan
    const list = (entry: unknown) =>
      entry === undefined || (Array.isArray(entry) && entry.every((item) => typeof item === "string"))
    if (typeof scan === "boolean") out.scan = scan
    else if (
      isObject(scan) &&
      Object.keys(scan).every((key) => key === "include" || key === "exclude") &&
      list(scan.include) &&
      list(scan.exclude)
    ) {
      out.scan = {
        include: [...((scan.include as string[] | undefined) ?? [])],
        exclude: [...((scan.exclude as string[] | undefined) ?? [])],
      }
    } else fail(`icon.clientBundle.scan must be a boolean or { include?, exclude? } (got ${shown(scan)})`)
  }
  if (value.sizeLimitKb !== undefined)
    out.sizeLimitKb = checkPositive(value.sizeLimitKb, "icon.clientBundle.sizeLimitKb")
  return out
}

function resolveCustomCollections(
  value: unknown,
  installed: Record<string, string>,
  ctx: OptionsContext,
): ResolvedIconOptions["customCollections"] {
  if (value === undefined) return []
  if (!Array.isArray(value))
    fail(`icon.customCollections must be an array of { prefix, dir, recursive? } (got ${shown(value)})`)
  const out: ResolvedIconOptions["customCollections"] = []
  for (const [index, entry] of value.entries()) {
    const at = `icon.customCollections[${index}]`
    if (!isObject(entry)) fail(`${at} must be { prefix, dir, recursive? } (got ${shown(entry)})`)
    checkKeys(entry, CUSTOM_KEYS, at)
    const { prefix, dir } = entry
    if (typeof prefix !== "string" || !NAME_PATTERN.test(prefix))
      fail(`${at}.prefix ${shown(prefix)} must match ${NAME_PATTERN}`)
    if (typeof dir !== "string" || dir === "") fail(`${at}.dir must be a non-empty string (got ${shown(dir)})`)
    const path = isAbsolute(dir)
      ? dir
      : ([ctx.rootDir, ...(ctx.layerRoots ?? [])]
          .map((root) => resolve(root, dir))
          .find((candidate) => ctx.exists(candidate)) ?? resolve(ctx.rootDir, dir))
    if (!ctx.exists(path)) fail(`${at}.dir ${shown(dir)} does not exist`)
    if (Object.hasOwn(installed, prefix)) fail(`${at}.prefix ${shown(prefix)} is already an installed collection`)
    if (out.some((seen) => seen.prefix === prefix)) fail(`${at}.prefix ${shown(prefix)} is used twice`)
    out.push({
      prefix,
      dir: path,
      recursive: entry.recursive === undefined ? false : checkBoolean(entry.recursive, `${at}.recursive`),
    })
  }
  return out
}

/** The keys of `icon` that `Icon` reads at render, checked; only the ones set. */
export function iconDefaults(input: IconOptions | undefined): IconDefaults {
  const raw: Record<string, unknown> = isObject(input) ? input : {}
  const out: IconDefaults = {}
  if (raw.size !== undefined) {
    if (typeof raw.size !== "string" && !(typeof raw.size === "number" && raw.size > 0))
      fail(`icon.size must be a string or a positive number (got ${shown(raw.size)})`)
    out.size = raw.size
  }
  if (raw.class !== undefined) {
    if (typeof raw.class !== "string") fail(`icon.class must be a string (got ${shown(raw.class)})`)
    out.class = raw.class
  }
  if (raw.mode !== undefined) {
    if (raw.mode !== "svg" && raw.mode !== "css") fail(`icon.mode ${shown(raw.mode)} is not "svg" or "css"`)
    out.mode = raw.mode
  }
  if (raw.aliases !== undefined) {
    const aliases = raw.aliases
    if (!isObject(aliases) || !Object.values(aliases).every((target) => typeof target === "string"))
      fail(`icon.aliases must be an object of strings (got ${shown(aliases)})`)
    out.aliases = { ...(aliases as Record<string, string>) }
  }
  return out
}

/** The part of `defaults` the app's own `runtimeConfig.public.icon` does not set, per key and per alias, so the app wins. */
export function iconDefaultsUnder(defaults: IconDefaults, app: unknown): IconDefaults {
  const own: Record<string, unknown> = isObject(app) ? app : {}
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(defaults)) {
    const set = own[key]
    if (key === "aliases" && isPlainRecord(set)) {
      const aliases = Object.fromEntries(
        Object.entries(value as Record<string, string>).filter(([name]) => set[name] === undefined),
      )
      if (Object.keys(aliases).length) out.aliases = aliases
    } else if (set === undefined) out[key] = value
  }
  return out as IconDefaults
}

/** `icon` of `hamur.config.ts` checked and merged over the defaults; every load error names its key. */
export function resolveOptions(input: IconOptions | undefined, ctx: OptionsContext): ResolvedIconOptions {
  const raw: unknown = input ?? {}
  if (!isObject(raw)) fail(`icon must be an object (got ${shown(raw)})`)
  checkKeys(raw, OPTION_KEYS, "icon")
  let provider: ResolvedIconOptions["provider"] = FILE_PRESETS.has(ctx.preset) ? "none" : "server"
  if (raw.provider !== undefined) {
    if (!PROVIDERS.includes(raw.provider as never))
      fail(`icon.provider ${shown(raw.provider)} is not "server", "iconify" or "none"`)
    provider = raw.provider as ResolvedIconOptions["provider"]
  }
  const installed = resolveServerBundle(raw.serverBundle ?? "local", ctx)
  const out: ResolvedIconOptions = {
    provider,
    iconifyApiEndpoint:
      raw.iconifyApiEndpoint === undefined ? "https://api.iconify.design" : resolveEndpoint(raw.iconifyApiEndpoint),
    fallbackToApi: raw.fallbackToApi === undefined ? false : checkBoolean(raw.fallbackToApi, "icon.fallbackToApi"),
    fetchTimeout: raw.fetchTimeout === undefined ? 1500 : checkPositive(raw.fetchTimeout, "icon.fetchTimeout"),
    installed,
    clientBundle: resolveClientBundle(raw.clientBundle),
    customCollections: resolveCustomCollections(raw.customCollections, installed, ctx),
    cssSelectorPrefix: "i-",
    cssWherePseudo: raw.cssWherePseudo === undefined ? true : checkBoolean(raw.cssWherePseudo, "icon.cssWherePseudo"),
    cssClasses: raw.cssClasses === undefined ? false : checkBoolean(raw.cssClasses, "icon.cssClasses"),
  }
  if (raw.cssSelectorPrefix !== undefined) {
    if (typeof raw.cssSelectorPrefix !== "string" || !SELECTOR_PREFIX.test(raw.cssSelectorPrefix))
      fail(`icon.cssSelectorPrefix ${shown(raw.cssSelectorPrefix)} must match ${SELECTOR_PREFIX}`)
    out.cssSelectorPrefix = raw.cssSelectorPrefix
  }
  if (raw.cssLayer !== undefined) {
    if (typeof raw.cssLayer !== "string" || raw.cssLayer === "")
      fail(`icon.cssLayer must be a non-empty string (got ${shown(raw.cssLayer)})`)
    out.cssLayer = raw.cssLayer
  }
  return out
}
