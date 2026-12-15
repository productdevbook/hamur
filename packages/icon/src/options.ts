import { isAbsolute, resolve } from "node:path"
import { NAME_PATTERN } from "./name.ts"
import type { IconDefaults, IconOptions } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { HAMUR_E5901 } from "./diagnostics/HAMUR_E5901.ts"
import { HAMUR_E5910 } from "./diagnostics/HAMUR_E5910.ts"
import { HAMUR_E5911 } from "./diagnostics/HAMUR_E5911.ts"
import { HAMUR_E5912 } from "./diagnostics/HAMUR_E5912.ts"
import { HAMUR_E5913 } from "./diagnostics/HAMUR_E5913.ts"
import { HAMUR_E5914 } from "./diagnostics/HAMUR_E5914.ts"
import { HAMUR_E5915 } from "./diagnostics/HAMUR_E5915.ts"
import { HAMUR_E5916 } from "./diagnostics/HAMUR_E5916.ts"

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

function checkKeys(input: Record<string, unknown>, allowed: string[], at: string): void {
  for (const key of Object.keys(input))
    if (!allowed.includes(key))
      throw new DiagnosticError(HAMUR_E5911, { subject: `${at}.${key}`, allowed: allowed.join(", ") })
}

function checkBoolean(value: unknown, at: string): boolean {
  if (typeof value !== "boolean")
    throw new DiagnosticError(HAMUR_E5901, { subject: at, expected: "a boolean", shown: shown(value) })
  return value
}

function checkPositive(value: unknown, at: string): number {
  if (!isPositiveInteger(value))
    throw new DiagnosticError(HAMUR_E5901, { subject: at, expected: "a positive integer", shown: shown(value) })
  return value
}

function resolveEndpoint(value: unknown): string {
  let url: URL | undefined
  try {
    url = typeof value === "string" ? new URL(value) : undefined
  } catch {}
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:"))
    throw new DiagnosticError(HAMUR_E5901, {
      subject: "icon.iconifyApiEndpoint",
      expected: "an http or https URL",
      shown: shown(value),
    })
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
    throw new DiagnosticError(HAMUR_E5901, {
      subject: "icon.serverBundle",
      expected: '"local", false or { collections: string[] }',
      shown: shown(value),
    })
  }
  for (const [index, prefix] of (collections as string[]).entries()) {
    const file = NAME_PATTERN.test(prefix) ? ctx.locate(prefix, true) : undefined
    if (!file)
      throw new DiagnosticError(HAMUR_E5910, {
        subject: `icon.serverBundle.collections[${index}]`,
        value: shown(prefix),
        expected: `installed; add @iconify-json/${prefix} to the app's dependencies`,
      })
    installed[prefix] = file
  }
  return installed
}

function resolveClientBundle(value: unknown): ResolvedIconOptions["clientBundle"] {
  const out: ResolvedIconOptions["clientBundle"] = { icons: [], scan: true, sizeLimitKb: 256 }
  if (value === undefined) return out
  if (!isObject(value))
    throw new DiagnosticError(HAMUR_E5901, { subject: "icon.clientBundle", expected: "an object", shown: shown(value) })
  checkKeys(value, CLIENT_BUNDLE_KEYS, "icon.clientBundle")
  if (value.icons !== undefined) {
    if (!Array.isArray(value.icons))
      throw new DiagnosticError(HAMUR_E5901, {
        subject: "icon.clientBundle.icons",
        expected: 'an array of "prefix:name"',
        shown: shown(value.icons),
      })
    for (const [index, icon] of value.icons.entries()) {
      const [prefix, name, more] = typeof icon === "string" ? icon.split(":") : []
      if (more !== undefined || !NAME_PATTERN.test(prefix ?? "") || !NAME_PATTERN.test(name ?? ""))
        throw new DiagnosticError(HAMUR_E5901, {
          subject: `icon.clientBundle.icons[${index}] ${shown(icon)}`,
          expected: '"prefix:name"',
          shown: shown(icon),
        })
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
    } else
      throw new DiagnosticError(HAMUR_E5901, {
        subject: "icon.clientBundle.scan",
        expected: "a boolean or { include?, exclude? }",
        shown: shown(scan),
      })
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
    throw new DiagnosticError(HAMUR_E5901, {
      subject: "icon.customCollections",
      expected: "an array of { prefix, dir, recursive? }",
      shown: shown(value),
    })
  const out: ResolvedIconOptions["customCollections"] = []
  for (const [index, entry] of value.entries()) {
    const at = `icon.customCollections[${index}]`
    if (!isObject(entry))
      throw new DiagnosticError(HAMUR_E5901, {
        subject: at,
        expected: "{ prefix, dir, recursive? }",
        shown: shown(entry),
      })
    checkKeys(entry, CUSTOM_KEYS, at)
    const { prefix, dir } = entry
    if (typeof prefix !== "string" || !NAME_PATTERN.test(prefix))
      throw new DiagnosticError(HAMUR_E5912, { at, prefix: shown(prefix), NAME_PATTERN: String(NAME_PATTERN) })
    if (typeof dir !== "string" || dir === "")
      throw new DiagnosticError(HAMUR_E5901, {
        subject: `${at}.dir`,
        expected: "a non-empty string",
        shown: shown(dir),
      })
    const path = isAbsolute(dir)
      ? dir
      : ([ctx.rootDir, ...(ctx.layerRoots ?? [])]
          .map((root) => resolve(root, dir))
          .find((candidate) => ctx.exists(candidate)) ?? resolve(ctx.rootDir, dir))
    if (!ctx.exists(path)) throw new DiagnosticError(HAMUR_E5913, { subject: `${at}.dir`, value: shown(dir) })
    if (Object.hasOwn(installed, prefix)) throw new DiagnosticError(HAMUR_E5914, { at, prefix: shown(prefix) })
    if (out.some((seen) => seen.prefix === prefix))
      throw new DiagnosticError(HAMUR_E5915, { at, prefix: shown(prefix) })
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
      throw new DiagnosticError(HAMUR_E5901, {
        subject: "icon.size",
        expected: "a string or a positive number",
        shown: shown(raw.size),
      })
    out.size = raw.size
  }
  if (raw.class !== undefined) {
    if (typeof raw.class !== "string")
      throw new DiagnosticError(HAMUR_E5901, { subject: "icon.class", expected: "a string", shown: shown(raw.class) })
    out.class = raw.class
  }
  if (raw.mode !== undefined) {
    if (raw.mode !== "svg" && raw.mode !== "css")
      throw new DiagnosticError(HAMUR_E5910, {
        subject: "icon.mode",
        value: shown(raw.mode),
        expected: '"svg" or "css"',
      })
    out.mode = raw.mode
  }
  if (raw.aliases !== undefined) {
    const aliases = raw.aliases
    if (!isObject(aliases) || !Object.values(aliases).every((target) => typeof target === "string"))
      throw new DiagnosticError(HAMUR_E5901, {
        subject: "icon.aliases",
        expected: "an object of strings",
        shown: shown(aliases),
      })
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
  if (!isObject(raw))
    throw new DiagnosticError(HAMUR_E5901, { subject: "icon", expected: "an object", shown: shown(raw) })
  checkKeys(raw, OPTION_KEYS, "icon")
  let provider: ResolvedIconOptions["provider"] = FILE_PRESETS.has(ctx.preset) ? "none" : "server"
  if (raw.provider !== undefined) {
    if (!PROVIDERS.includes(raw.provider as never))
      throw new DiagnosticError(HAMUR_E5910, {
        subject: "icon.provider",
        value: shown(raw.provider),
        expected: '"server", "iconify" or "none"',
      })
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
      throw new DiagnosticError(HAMUR_E5916, {
        cssSelectorPrefix: shown(raw.cssSelectorPrefix),
        SELECTOR_PREFIX: String(SELECTOR_PREFIX),
      })
    out.cssSelectorPrefix = raw.cssSelectorPrefix
  }
  if (raw.cssLayer !== undefined) {
    if (typeof raw.cssLayer !== "string" || raw.cssLayer === "")
      throw new DiagnosticError(HAMUR_E5901, {
        subject: "icon.cssLayer",
        expected: "a non-empty string",
        shown: shown(raw.cssLayer),
      })
    out.cssLayer = raw.cssLayer
  }
  return out
}
