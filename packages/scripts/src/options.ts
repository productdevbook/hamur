import { isScriptSrc } from "./runtime/globals.ts"
import { checkEntryInput, shown } from "./runtime/input-schema.ts"
import type {
  PrivacyFlags,
  ScriptConfigTrigger,
  ScriptDefaultOptions,
  ScriptRegistryEntry,
  ScriptsOptions,
} from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6301 } from "./diagnostics/HAMUR_E6301.ts"
import { HAMUR_E6302 } from "./diagnostics/HAMUR_E6302.ts"
import { HAMUR_E6303 } from "./diagnostics/HAMUR_E6303.ts"
import { HAMUR_E6329 } from "./diagnostics/HAMUR_E6329.ts"
import { HAMUR_E6330 } from "./diagnostics/HAMUR_E6330.ts"
import { HAMUR_E6331 } from "./diagnostics/HAMUR_E6331.ts"
import { HAMUR_E6332 } from "./diagnostics/HAMUR_E6332.ts"
import { HAMUR_E6333 } from "./diagnostics/HAMUR_E6333.ts"
import { HAMUR_E6334 } from "./diagnostics/HAMUR_E6334.ts"
import { HAMUR_E6335 } from "./diagnostics/HAMUR_E6335.ts"
import { HAMUR_E6336 } from "./diagnostics/HAMUR_E6336.ts"
import { HAMUR_E6337 } from "./diagnostics/HAMUR_E6337.ts"
import { HAMUR_E6338 } from "./diagnostics/HAMUR_E6338.ts"

const KEYS = ["registry", "globals", "defaultScriptOptions", "bundle", "bundleFallback", "privacy", "debug"]
export const PRIVACY_FLAGS = ["ip", "userAgent", "language", "screen", "timezone", "hardware"] as const
const TRIGGERS = ["client", "server", "manual"]
const STRATEGIES = [false, "preload", "preconnect", "dns-prefetch"]
const CROSSORIGIN = ["anonymous", "use-credentials", false]
const INPUT_KEYS = ["src", "async", "defer", "type", "nomodule", "integrity", "crossorigin", "referrerpolicy", "key"]

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype

/** One `scripts.registry` value: the input, and the trigger when it was given as `[input, { trigger }]`. */
export interface ConfiguredScript {
  input: unknown
  trigger?: ScriptConfigTrigger
  /** `[input, { privacy }]`, over `scripts.privacy` for this entry's collection proxy. */
  privacy?: PrivacyFlags
}

/** One `scripts.globals` value: the input as `{ src, … }`, which is what `runtimeConfig.public.scripts.globals.<name>` holds. */
export interface ConfiguredGlobal {
  input: Record<string, string | boolean>
  trigger?: ScriptConfigTrigger
}

export interface ResolvedScriptsOptions {
  registry: Record<string, ConfiguredScript>
  globals: Record<string, ConfiguredGlobal>
  defaultScriptOptions: ScriptDefaultOptions
  bundle: string[]
  bundleFallback: boolean
  privacy: PrivacyFlags
  debug: boolean
}

/** `scripts.privacy` or a registry entry's `privacy`: booleans of the six flags. */
function checkPrivacy(value: unknown, path: string): PrivacyFlags {
  if (!isPlainObject(value))
    throw new DiagnosticError(HAMUR_E6301, { subject: path, expected: "an object", shown: shown(value) })
  for (const [key, flag] of Object.entries(value)) {
    if (key === "cookie" || key === "authorization") throw new DiagnosticError(HAMUR_E6333, { path, key })
    if (!(PRIVACY_FLAGS as readonly string[]).includes(key))
      throw new DiagnosticError(HAMUR_E6334, { path, key, PRIVACY_FLAGS: PRIVACY_FLAGS.join(", ") })
    if (typeof flag !== "boolean")
      throw new DiagnosticError(HAMUR_E6301, { subject: `${path}.${key}`, expected: "a boolean", shown: shown(flag) })
  }
  return { ...(value as PrivacyFlags) }
}

function checkTriggerOption(
  options: unknown,
  path: string,
  keys: readonly string[] = ["trigger"],
): ScriptConfigTrigger | undefined {
  if (!isPlainObject(options))
    throw new DiagnosticError(HAMUR_E6301, { subject: path, expected: `{ ${keys.join(", ")} }`, shown: shown(options) })
  for (const key of Object.keys(options)) {
    if (!keys.includes(key))
      throw new DiagnosticError(HAMUR_E6330, { subject: `${path}.${key}`, allowed: keys.join(", ") })
  }
  const trigger = options.trigger
  if (trigger !== undefined && !TRIGGERS.includes(trigger as string))
    throw new DiagnosticError(HAMUR_E6329, {
      subject: `${path}.trigger`,
      value: shown(trigger),
      expected: '"client", "server" or "manual"',
    })
  return trigger as ScriptConfigTrigger | undefined
}

function checkSrc(src: unknown, path: string): string {
  if (typeof src !== "string" || src === "")
    throw new DiagnosticError(HAMUR_E6301, { subject: path, expected: "a non-empty string", shown: shown(src) })
  if (!isScriptSrc(src))
    throw new DiagnosticError(HAMUR_E6331, {
      subject: path,
      value: JSON.stringify(src),
      expected: 'an absolute http or https URL, or start with "/"',
    })
  return src
}

/** `{ src, … }` of a global's input, with only the attributes `ScriptInput` names. */
function globalInput(input: unknown, path: string): Record<string, string | boolean> {
  if (typeof input === "string") {
    checkSrc(input, path)
    return { src: input }
  }
  if (!isPlainObject(input))
    throw new DiagnosticError(HAMUR_E6301, { subject: path, expected: "a URL or a script input", shown: shown(input) })
  for (const [key, value] of Object.entries(input)) {
    if (!INPUT_KEYS.includes(key) && !key.startsWith("data-"))
      throw new DiagnosticError(HAMUR_E6335, { path, key, INPUT_KEYS: INPUT_KEYS.join(", ") })
    if (typeof value !== "string" && typeof value !== "boolean")
      throw new DiagnosticError(HAMUR_E6301, {
        subject: `${path}.${key}`,
        expected: "a string or a boolean",
        shown: shown(value),
      })
  }
  checkSrc(input.src, `${path}.src`)
  return { ...(input as Record<string, string | boolean>) }
}

function resolveGlobals(value: unknown, registry: Record<string, ConfiguredScript>): Record<string, ConfiguredGlobal> {
  if (!isPlainObject(value))
    throw new DiagnosticError(HAMUR_E6301, { subject: "scripts.globals", expected: "an object", shown: shown(value) })
  const globals: Record<string, ConfiguredGlobal> = {}
  for (const [name, item] of Object.entries(value)) {
    const path = `scripts.globals.${name}`
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name))
      throw new DiagnosticError(HAMUR_E6331, {
        subject: "scripts.globals key",
        value: JSON.stringify(name),
        expected: "letters and digits, starting with a letter",
      })
    if (Object.hasOwn(registry, name)) throw new DiagnosticError(HAMUR_E6303, { path })
    if (typeof item === "string") {
      globals[name] = { input: globalInput(item, path) }
      continue
    }
    if (!Array.isArray(item))
      throw new DiagnosticError(HAMUR_E6301, {
        subject: path,
        expected: "a URL or [input, options]",
        shown: shown(item),
      })
    if (item.length < 1 || item.length > 2)
      throw new DiagnosticError(HAMUR_E6332, {
        subject: path,
        expected: `a URL or [input, options] (got an array of ${item.length})`,
      })
    const input = globalInput(item[0], `${path}[0]`)
    const trigger = checkTriggerOption(item[1] ?? {}, `${path}[1]`)
    globals[name] = trigger === undefined ? { input } : { input, trigger }
  }
  const seen = new Map<string, string>()
  for (const [name, { input }] of Object.entries(globals)) {
    const key = String(input.key ?? input.src)
    const first = seen.get(key)
    if (first !== undefined)
      throw new DiagnosticError(HAMUR_E6302, { name, key: JSON.stringify(key), other: `scripts.globals.${first}` })
    seen.set(key, name)
  }
  return globals
}

function resolveDefaults(value: unknown): ScriptDefaultOptions {
  const path = "scripts.defaultScriptOptions"
  if (!isPlainObject(value))
    throw new DiagnosticError(HAMUR_E6301, { subject: path, expected: "an object", shown: shown(value) })
  for (const key of Object.keys(value)) {
    if (!["trigger", "warmupStrategy", "crossorigin"].includes(key))
      throw new DiagnosticError(HAMUR_E6330, {
        subject: `${path}.${key}`,
        allowed: "trigger, warmupStrategy, crossorigin",
      })
  }
  const { trigger, warmupStrategy, crossorigin } = value
  if (trigger !== undefined && !TRIGGERS.includes(trigger as string))
    throw new DiagnosticError(HAMUR_E6329, {
      subject: `${path}.trigger`,
      value: shown(trigger),
      expected: '"client", "server" or "manual"',
    })
  if (warmupStrategy !== undefined && !STRATEGIES.includes(warmupStrategy as string))
    throw new DiagnosticError(HAMUR_E6329, {
      subject: `${path}.warmupStrategy`,
      value: shown(warmupStrategy),
      expected: 'false, "preload", "preconnect" or "dns-prefetch"',
    })
  if (crossorigin !== undefined && !CROSSORIGIN.includes(crossorigin as string))
    throw new DiagnosticError(HAMUR_E6329, {
      subject: `${path}.crossorigin`,
      value: shown(crossorigin),
      expected: '"anonymous", "use-credentials" or false',
    })
  return { ...(value as ScriptDefaultOptions) }
}

/** The shape of the `scripts` key and its load errors; each registry input is checked against its entry by `checkRegistry`. */
export function resolveOptions(input: ScriptsOptions | undefined): ResolvedScriptsOptions {
  const given = (input ?? {}) as Record<string, unknown>
  for (const key of Object.keys(given)) {
    if (!KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E6330, { subject: `scripts.${key}`, allowed: KEYS.join(", ") })
  }
  const registry: Record<string, ConfiguredScript> = {}
  const value = given.registry ?? {}
  if (!isPlainObject(value))
    throw new DiagnosticError(HAMUR_E6301, { subject: "scripts.registry", expected: "an object", shown: shown(value) })
  for (const [name, item] of Object.entries(value)) {
    if (!Array.isArray(item)) {
      registry[name] = { input: item }
      continue
    }
    const path = `scripts.registry.${name}`
    if (item.length < 1 || item.length > 2)
      throw new DiagnosticError(HAMUR_E6332, {
        subject: path,
        expected: `an input or [input, { trigger }] (got an array of ${item.length})`,
      })
    const options = item[1] ?? {}
    const trigger = checkTriggerOption(options, `${path}[1]`, ["trigger", "privacy"])
    const privacy = options.privacy === undefined ? undefined : checkPrivacy(options.privacy, `${path}[1].privacy`)
    registry[name] = {
      input: item[0],
      ...(trigger === undefined ? {} : { trigger }),
      ...(privacy === undefined ? {} : { privacy }),
    }
  }
  const debug = given.debug ?? false
  if (typeof debug !== "boolean")
    throw new DiagnosticError(HAMUR_E6301, { subject: "scripts.debug", expected: "a boolean", shown: shown(debug) })
  const bundleFallback = given.bundleFallback ?? false
  if (typeof bundleFallback !== "boolean")
    throw new DiagnosticError(HAMUR_E6301, {
      subject: "scripts.bundleFallback",
      expected: "a boolean",
      shown: shown(bundleFallback),
    })
  const privacy = checkPrivacy(given.privacy ?? {}, "scripts.privacy")
  return {
    registry,
    globals: resolveGlobals(given.globals ?? {}, registry),
    defaultScriptOptions: resolveDefaults(given.defaultScriptOptions ?? {}),
    bundle: resolveBundle(given.bundle ?? []),
    bundleFallback,
    privacy,
    debug,
  }
}

const HAS_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:|^\//

function isHttpsURL(value: string): boolean {
  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}

/** `scripts.bundle` is a list of https URLs and registry names; a name is checked against the entries by `bundleURLs`. */
function resolveBundle(value: unknown): string[] {
  if (!Array.isArray(value))
    throw new DiagnosticError(HAMUR_E6301, {
      subject: "scripts.bundle",
      expected: "an array of https URLs and registry names",
      shown: shown(value),
    })
  return value.map((item: unknown, index) => {
    const path = `scripts.bundle[${index}]`
    if (typeof item !== "string" || item === "")
      throw new DiagnosticError(HAMUR_E6301, {
        subject: path,
        expected: "an https URL or a registry name",
        shown: shown(item),
      })
    if (HAS_SCHEME.test(item) && !isHttpsURL(item))
      throw new DiagnosticError(HAMUR_E6331, {
        subject: path,
        value: JSON.stringify(item),
        expected: "an https URL or a registry name",
      })
    if (!HAS_SCHEME.test(item) && !/^[A-Za-z][A-Za-z0-9]*$/.test(item))
      throw new DiagnosticError(HAMUR_E6329, {
        subject: path,
        value: JSON.stringify(item),
        expected: "a URL or a registry name that can be bundled",
      })
    return item
  })
}

/**
 * The URLs `scripts.bundle` names, each once, in order and as written (the table is keyed by the `src` a call gives); a name
 * gives the URL its entry computes from its `scripts.registry` input. With `partial`, a name that is not one of `entries` yet is skipped:
 * `scripts:registry` may add it later.
 */
export function bundleURLs(
  options: Pick<ResolvedScriptsOptions, "bundle" | "registry">,
  entries: Record<string, ScriptRegistryEntry>,
  partial = false,
): string[] {
  const urls = new Set<string>()
  options.bundle.forEach((item, index) => {
    if (HAS_SCHEME.test(item)) {
      urls.add(item)
      return
    }
    const path = `scripts.bundle[${index}] ${JSON.stringify(item)}`
    const entry = Object.hasOwn(entries, item) ? entries[item] : undefined
    if (!entry && partial) return
    if (!entry || entry.bundle !== true) throw new DiagnosticError(HAMUR_E6336, { path })
    if (!Object.hasOwn(options.registry, item))
      throw new DiagnosticError(HAMUR_E6337, {
        subject: path,
        requirement: `scripts.registry.${item}, whose input gives its URL`,
      })
    const { src } = entry.script(checkEntryInput(entry, options.registry[item]!.input, `scripts.registry.${item}`))
    if (!isHttpsURL(src)) throw new DiagnosticError(HAMUR_E6338, { path, src: JSON.stringify(src) })
    urls.add(src)
  })
  return [...urls]
}

/**
 * Each of `names` is an entry, and its input passes the entry's schema (an issue is named on the entry:
 * `scripts.registry.googleAnalytics.id`); no global loads the entry's script.
 */
export function checkRegistry(
  registry: Record<string, ConfiguredScript>,
  entries: Record<string, ScriptRegistryEntry>,
  names: readonly string[] = Object.keys(registry),
  globals: Record<string, ConfiguredGlobal> = {},
): void {
  for (const name of names) {
    const entry = Object.hasOwn(entries, name) ? entries[name] : undefined
    if (!entry)
      throw new DiagnosticError(HAMUR_E6329, {
        subject: "scripts.registry key",
        value: JSON.stringify(name),
        expected: `a registry script; use one of ${Object.keys(entries).join(", ")} or scripts.globals`,
      })
    const value = checkEntryInput(entry, registry[name]!.input, `scripts.registry.${name}`)
    if (Object.keys(globals).length === 0) continue
    const { src } = entry.script(value)
    const global = Object.entries(globals).find(([, { input }]) => input.src === src)
    if (global)
      throw new DiagnosticError(HAMUR_E6302, {
        name: global[0],
        key: JSON.stringify(src),
        other: `scripts.registry.${name}`,
      })
  }
}

/** One script `scripts.globals` or `scripts.registry` loads on every page: its name, its `src` at build time and the `integrity` it pins. */
export interface ConfiguredSource {
  name: string
  src: string
  integrity?: string
}

/** What the config loads by name, for the integrity pins of `scripts.bundle` and the run-time warning when the env moves a bundled URL. */
export function configuredScripts(
  options: Pick<ResolvedScriptsOptions, "globals" | "registry">,
  entries: Record<string, ScriptRegistryEntry>,
): ConfiguredSource[] {
  const scripts: ConfiguredSource[] = []
  const add = (name: string, src: string, integrity: unknown) =>
    scripts.push(typeof integrity === "string" && integrity !== "" ? { name, src, integrity } : { name, src })
  for (const [name, { input }] of Object.entries(options.globals)) add(name, String(input.src), input.integrity)
  for (const [name, { input }] of Object.entries(options.registry)) {
    const entry = Object.hasOwn(entries, name) ? entries[name] : undefined
    if (!entry) continue
    const script = entry.script(checkEntryInput(entry, input, `scripts.registry.${name}`))
    add(name, script.src, script.integrity)
  }
  return scripts
}
