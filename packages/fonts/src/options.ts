import { isAbsolute, resolve } from "node:path"
import { SYSTEM_METRICS } from "./build/fallbacks.ts"
import type { FontDefaults, FontDisplay, FontFormat, FontProvider, FontStyle, FontWeight } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5701 } from "./diagnostics/HAMUR_E5701.ts"
import { HAMUR_E5707 } from "./diagnostics/HAMUR_E5707.ts"
import { HAMUR_E5708 } from "./diagnostics/HAMUR_E5708.ts"
import { HAMUR_E5709 } from "./diagnostics/HAMUR_E5709.ts"
import { HAMUR_E5710 } from "./diagnostics/HAMUR_E5710.ts"
import { HAMUR_E5711 } from "./diagnostics/HAMUR_E5711.ts"
import { HAMUR_E5712 } from "./diagnostics/HAMUR_E5712.ts"
import { HAMUR_E5713 } from "./diagnostics/HAMUR_E5713.ts"
import { HAMUR_E5714 } from "./diagnostics/HAMUR_E5714.ts"
import { HAMUR_E5715 } from "./diagnostics/HAMUR_E5715.ts"
import { HAMUR_E5716 } from "./diagnostics/HAMUR_E5716.ts"
import { HAMUR_E5717 } from "./diagnostics/HAMUR_E5717.ts"
import { HAMUR_E5718 } from "./diagnostics/HAMUR_E5718.ts"

export const BUILT_IN_PROVIDERS = ["local", "npm", "google", "bunny", "fontshare", "fontsource", "googleicons", "adobe"]
export const FALLBACK_SYSTEM_FONTS = Object.keys(SYSTEM_METRICS)

const OPTION_KEYS = [
  "enabled",
  "priority",
  "providers",
  "defaults",
  "families",
  "processCSSVariables",
  "fallbacks",
  "localSources",
  "cache",
  "throwOnError",
]
const DEFAULT_KEYS = ["weights", "styles", "subsets", "display", "formats", "preload"]
const FAMILY_KEYS = [
  "name",
  "provider",
  "src",
  ...DEFAULT_KEYS,
  "unicodeRange",
  "stretch",
  "featureSettings",
  "variationSettings",
  "glyphs",
  "global",
]
const STYLES = ["normal", "italic", "oblique"]
const DISPLAYS = ["auto", "block", "swap", "fallback", "optional"]
const FORMATS = ["woff2", "woff", "ttf", "otf"]

const DEFAULTS: FontDefaults = {
  weights: [400],
  styles: ["normal"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  formats: ["woff2"],
  preload: true,
}
const FALLBACKS: Record<string, string[]> = {
  "sans-serif": ["Arial"],
  serif: ["Times New Roman"],
  monospace: ["Courier New"],
}

export interface ResolvedFamily extends FontDefaults {
  name: string
  provider?: string
  /** Absolute paths. */
  src?: string[]
  /** The family lists its own `weights`, not the defaults'. */
  ownWeights: boolean
  unicodeRange?: string
  stretch?: string
  featureSettings?: string
  variationSettings?: string
  glyphs?: string
  global: boolean
}

export interface ResolvedFontsOptions {
  enabled: boolean
  priority: string[]
  /** Built-in providers set to `false`. */
  disabled: Set<string>
  /** `providers.<name>.options`. */
  providerOptions: Record<string, Record<string, unknown>>
  /** The default export of each file of `providers`, by key. */
  custom: Record<string, FontProvider>
  defaults: FontDefaults
  families: ResolvedFamily[]
  processCSSVariables: boolean | "font-prefixed-only"
  fallbacks: false | Record<string, string[]>
  localSources: boolean
  cache: boolean
  throwOnError: boolean
}

export interface OptionsContext {
  rootDir: string
  exists(path: string): boolean
  /** The default export of the file. */
  load(file: string): Promise<unknown>
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const shown = (value: unknown): string =>
  typeof value === "function" ? "a function" : (JSON.stringify(value) ?? String(value))
const list = (values: readonly string[]): string => values.join(", ")

/** A path of the config: a `package.json` `imports` key, an absolute path or a path from the app root. */
export function resolveConfigPath(ctx: Pick<OptionsContext, "rootDir">, path: string): string {
  if (path.startsWith("#")) {
    try {
      return Bun.resolveSync(path, ctx.rootDir)
    } catch {
      return path
    }
  }
  return isAbsolute(path) ? path : resolve(ctx.rootDir, path)
}

const isCssWeight = (value: unknown): boolean => {
  const inRange = (n: number) => Number.isFinite(n) && n >= 1 && n <= 1000
  if (typeof value === "number") return inRange(value)
  if (typeof value !== "string") return false
  const parts = value.split(" ")
  if (parts.length > 2 || !parts.every((part) => /^\d+(?:\.\d+)?$/.test(part))) return false
  return parts.every((part) => inRange(Number(part)))
}

function oneOf<T extends string>(value: unknown, allowed: readonly string[], at: string, what: string): T {
  if (typeof value !== "string" || !allowed.includes(value))
    throw new DiagnosticError(HAMUR_E5707, { subject: at, value: shown(value), expected: `${what} (${list(allowed)})` })
  return value as T
}

function checkBoolean(value: unknown, at: string): boolean {
  if (typeof value !== "boolean")
    throw new DiagnosticError(HAMUR_E5701, { subject: at, expected: "a boolean", shown: shown(value) })
  return value
}

/** The keys of `FontDefaults` in `input`, checked; `at` is `fonts.defaults` or `fonts.families[<i>]`. */
function resolveDefaultKeys(input: Record<string, unknown>, at: string): Partial<FontDefaults> {
  const out: Partial<FontDefaults> = {}
  if (input.weights !== undefined) {
    if (!Array.isArray(input.weights))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `${at}.weights`,
        expected: "an array of CSS weights",
        shown: shown(input.weights),
      })
    input.weights.forEach((weight, i) => {
      if (!isCssWeight(weight))
        throw new DiagnosticError(HAMUR_E5701, {
          subject: `${at}.weights[${i}]`,
          expected: 'a CSS weight, 1 to 1000, or a range such as "100 900"',
          shown: shown(weight),
        })
    })
    out.weights = [...input.weights] as FontWeight[]
  }
  if (input.styles !== undefined) {
    if (!Array.isArray(input.styles))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `${at}.styles`,
        expected: "an array of styles",
        shown: shown(input.styles),
      })
    out.styles = input.styles.map((style, i) => oneOf<FontStyle>(style, STYLES, `${at}.styles[${i}]`, "a style"))
  }
  if (input.subsets !== undefined) {
    if (!Array.isArray(input.subsets))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `${at}.subsets`,
        expected: "an array of subset names",
        shown: shown(input.subsets),
      })
    if (!input.subsets.length) throw new DiagnosticError(HAMUR_E5711, { at })
    input.subsets.forEach((subset, i) => {
      if (typeof subset !== "string" || subset === "")
        throw new DiagnosticError(HAMUR_E5701, {
          subject: `${at}.subsets[${i}]`,
          expected: "a subset name",
          shown: shown(subset),
        })
    })
    out.subsets = [...(input.subsets as string[])]
  }
  if (input.display !== undefined)
    out.display = oneOf<FontDisplay>(input.display, DISPLAYS, `${at}.display`, "a font-display value")
  if (input.formats !== undefined) {
    if (!Array.isArray(input.formats))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `${at}.formats`,
        expected: "an array of font formats",
        shown: shown(input.formats),
      })
    out.formats = input.formats.map((format, i) =>
      oneOf<FontFormat>(format, FORMATS, `${at}.formats[${i}]`, "a font format"),
    )
  }
  if (input.preload !== undefined) out.preload = checkBoolean(input.preload, `${at}.preload`)
  return out
}

async function resolveProviders(
  input: unknown,
  ctx: OptionsContext,
): Promise<Pick<ResolvedFontsOptions, "disabled" | "providerOptions" | "custom">> {
  const out = {
    disabled: new Set<string>(),
    providerOptions: {} as Record<string, Record<string, unknown>>,
    custom: {} as Record<string, FontProvider>,
  }
  if (input === undefined) return out
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E5701, { subject: "fonts.providers", expected: "an object", shown: shown(input) })
  for (const [name, value] of Object.entries(input)) {
    const at = `fonts.providers.${name}`
    if (value === false) {
      out.disabled.add(name)
    } else if (typeof value === "string") {
      const file = resolveConfigPath(ctx, value)
      if (!ctx.exists(file)) throw new DiagnosticError(HAMUR_E5709, { subject: at, value: JSON.stringify(value) })
      let exported: unknown
      try {
        exported = await ctx.load(file)
      } catch (error) {
        throw new DiagnosticError(HAMUR_E5712, {
          at,
          value: JSON.stringify(value),
          error: error instanceof Error ? error.message : String(error),
        })
      }
      if (!isObject(exported) || typeof exported.name !== "string" || typeof exported.resolveFont !== "function") {
        throw new DiagnosticError(HAMUR_E5713, { at, value: JSON.stringify(value), exported: shown(exported) })
      }
      if (exported.name !== name)
        throw new DiagnosticError(HAMUR_E5714, {
          at,
          value: JSON.stringify(value),
          name: JSON.stringify(exported.name),
        })
      out.custom[name] = exported as unknown as FontProvider
    } else if (isObject(value) && Object.keys(value).every((key) => key === "options")) {
      const options = value.options
      if (options !== undefined && !isObject(options))
        throw new DiagnosticError(HAMUR_E5701, {
          subject: `${at}.options`,
          expected: "an object",
          shown: shown(options),
        })
      if (options) out.providerOptions[name] = options
      if (name === "adobe" && (typeof options?.id !== "string" || options.id === ""))
        throw new DiagnosticError(HAMUR_E5710, {})
    } else {
      throw new DiagnosticError(HAMUR_E5701, {
        subject: at,
        expected: "false, a file path or { options }",
        shown: shown(value),
      })
    }
  }
  return out
}

function resolveFallbacks(input: unknown): false | Record<string, string[]> {
  if (input === undefined) return { ...FALLBACKS }
  if (input === false) return false
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E5701, {
      subject: "fonts.fallbacks",
      expected: "false or an object of system font lists",
      shown: shown(input),
    })
  const out = { ...FALLBACKS }
  for (const [generic, fonts] of Object.entries(input)) {
    if (!Array.isArray(fonts))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `fonts.fallbacks.${generic}`,
        expected: "an array of system fonts",
        shown: shown(fonts),
      })
    fonts.forEach((font, i) => {
      if (typeof font !== "string" || !FALLBACK_SYSTEM_FONTS.includes(font))
        throw new DiagnosticError(HAMUR_E5715, {
          generic,
          i,
          font: shown(font),
          FALLBACK_SYSTEM_FONTS: list(FALLBACK_SYSTEM_FONTS),
        })
    })
    out[generic] = [...(fonts as string[])]
  }
  return out
}

function resolveFamilies(
  input: unknown,
  defaults: FontDefaults,
  providerNames: Set<string>,
  ctx: OptionsContext,
  adobeId: boolean,
): ResolvedFamily[] {
  if (input === undefined) return []
  if (!Array.isArray(input))
    throw new DiagnosticError(HAMUR_E5701, { subject: "fonts.families", expected: "an array", shown: shown(input) })
  const seen = new Set<string>()
  return input.map((entry: unknown, index) => {
    const at = `fonts.families[${index}]`
    if (!isObject(entry))
      throw new DiagnosticError(HAMUR_E5701, { subject: at, expected: "an object", shown: shown(entry) })
    for (const key of Object.keys(entry))
      if (!FAMILY_KEYS.includes(key))
        throw new DiagnosticError(HAMUR_E5708, { subject: `${at}.${key}`, allowed: list(FAMILY_KEYS) })
    const { name } = entry
    if (typeof name !== "string" || name.trim() === "")
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `${at}.name`,
        expected: "a non-empty string",
        shown: shown(name),
      })
    const key = name.trim().toLowerCase()
    if (seen.has(key)) throw new DiagnosticError(HAMUR_E5716, { at, name: JSON.stringify(name) })
    seen.add(key)
    if (
      entry.provider !== undefined &&
      (typeof entry.provider !== "string" || (entry.provider !== "none" && !providerNames.has(entry.provider)))
    ) {
      throw new DiagnosticError(HAMUR_E5707, {
        subject: `${at}.provider`,
        value: shown(entry.provider),
        expected: '"none", a built-in provider or a key of fonts.providers',
      })
    }
    if (entry.provider === "adobe" && !adobeId) throw new DiagnosticError(HAMUR_E5710, {})
    if (entry.src !== undefined && entry.provider !== undefined) throw new DiagnosticError(HAMUR_E5717, { at })
    let src: string[] | undefined
    if (entry.src !== undefined) {
      const given = typeof entry.src === "string" ? [entry.src] : entry.src
      if (!Array.isArray(given) || !given.length || given.some((file) => typeof file !== "string" || file === "")) {
        throw new DiagnosticError(HAMUR_E5701, {
          subject: `${at}.src`,
          expected: "a file path or a list of file paths",
          shown: shown(entry.src),
        })
      }
      src = (given as string[]).map((file) => {
        const path = resolveConfigPath(ctx, file)
        if (!ctx.exists(path))
          throw new DiagnosticError(HAMUR_E5709, { subject: `${at}.src`, value: JSON.stringify(file) })
        return path
      })
    }
    if (entry.glyphs !== undefined && typeof entry.glyphs !== "string")
      throw new DiagnosticError(HAMUR_E5701, {
        subject: `${at}.glyphs`,
        expected: "a string",
        shown: shown(entry.glyphs),
      })
    if (entry.global !== undefined) checkBoolean(entry.global, `${at}.global`)
    for (const descriptor of ["unicodeRange", "stretch", "featureSettings", "variationSettings"]) {
      if (entry[descriptor] !== undefined && typeof entry[descriptor] !== "string")
        throw new DiagnosticError(HAMUR_E5701, {
          subject: `${at}.${descriptor}`,
          expected: "a string",
          shown: shown(entry[descriptor]),
        })
    }
    const own = resolveDefaultKeys(entry, at)
    if (src && own.weights && own.weights.length > src.length)
      throw new DiagnosticError(HAMUR_E5718, {
        at,
        weights: own.weights.length,
        src: src.length,
        s: src.length === 1 ? "" : "s",
      })
    const text = (key: string): string | undefined =>
      typeof entry[key] === "string" ? (entry[key] as string) : undefined
    const optional = {
      provider: text("provider"),
      glyphs: text("glyphs"),
      unicodeRange: text("unicodeRange"),
      stretch: text("stretch"),
      featureSettings: text("featureSettings"),
      variationSettings: text("variationSettings"),
    }
    return {
      ...defaults,
      ...own,
      name,
      ownWeights: own.weights !== undefined,
      global: entry.global === true,
      ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value !== undefined)),
      ...(src ? { src } : {}),
    }
  })
}

/** Run after `fonts:providers`, which may add the names `priority` lists. */
export function checkPriority(priority: readonly string[], providers: Iterable<string>): void {
  const known = new Set([...BUILT_IN_PROVIDERS, ...providers])
  priority.forEach((name, i) => {
    if (!known.has(name))
      throw new DiagnosticError(HAMUR_E5707, {
        subject: `fonts.priority[${i}]`,
        value: shown(name),
        expected: `a provider (${list(BUILT_IN_PROVIDERS)}, or a key of fonts.providers)`,
      })
  })
}

/** Checks the options of `fonts()` and fills in their defaults; the first wrong value throws a message naming its key. */
export async function resolveOptions(input: unknown, ctx: OptionsContext): Promise<ResolvedFontsOptions> {
  const given = input ?? {}
  if (!isObject(given))
    throw new DiagnosticError(HAMUR_E5701, { subject: "fonts", expected: "an object", shown: shown(given) })
  for (const key of Object.keys(given))
    if (!OPTION_KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E5708, { subject: `fonts.${key}`, allowed: list(OPTION_KEYS) })
  const enabled = given.enabled === undefined ? true : checkBoolean(given.enabled, "fonts.enabled")
  const providers = await resolveProviders(given.providers, ctx)
  const providerNames = new Set([
    ...BUILT_IN_PROVIDERS,
    ...Object.keys(isObject(given.providers) ? given.providers : {}),
  ])
  let priority = [...BUILT_IN_PROVIDERS]
  if (given.priority !== undefined) {
    if (!Array.isArray(given.priority))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: "fonts.priority",
        expected: "an array of provider names",
        shown: shown(given.priority),
      })
    given.priority.forEach((name, i) => {
      if (typeof name !== "string")
        throw new DiagnosticError(HAMUR_E5707, {
          subject: `fonts.priority[${i}]`,
          value: shown(name),
          expected: "a provider name",
        })
    })
    priority = [...(given.priority as string[])]
  }
  let defaults = DEFAULTS
  if (given.defaults !== undefined) {
    if (!isObject(given.defaults))
      throw new DiagnosticError(HAMUR_E5701, {
        subject: "fonts.defaults",
        expected: "an object",
        shown: shown(given.defaults),
      })
    for (const key of Object.keys(given.defaults))
      if (!DEFAULT_KEYS.includes(key))
        throw new DiagnosticError(HAMUR_E5708, { subject: `fonts.defaults.${key}`, allowed: list(DEFAULT_KEYS) })
    defaults = { ...DEFAULTS, ...resolveDefaultKeys(given.defaults, "fonts.defaults") }
  }
  const families = resolveFamilies(
    given.families,
    defaults,
    providerNames,
    ctx,
    providers.providerOptions.adobe?.id !== undefined,
  )
  const css = given.processCSSVariables
  if (css !== undefined && css !== true && css !== false && css !== "font-prefixed-only")
    throw new DiagnosticError(HAMUR_E5701, {
      subject: "fonts.processCSSVariables",
      expected: 'true, false or "font-prefixed-only"',
      shown: shown(css),
    })
  return {
    enabled,
    priority,
    ...providers,
    defaults,
    families,
    processCSSVariables: css ?? "font-prefixed-only",
    fallbacks: resolveFallbacks(given.fallbacks),
    localSources: given.localSources === undefined ? true : checkBoolean(given.localSources, "fonts.localSources"),
    cache: given.cache === undefined ? true : checkBoolean(given.cache, "fonts.cache"),
    throwOnError: given.throwOnError === undefined ? false : checkBoolean(given.throwOnError, "fonts.throwOnError"),
  }
}
