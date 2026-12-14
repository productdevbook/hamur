import { isAbsolute, resolve } from "node:path"
import { SYSTEM_METRICS } from "./build/fallbacks.ts"
import type { FontDefaults, FontDisplay, FontFormat, FontProvider, FontStyle, FontWeight } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5701 } from "./diagnostics/HAMUR_E5701.ts"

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

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E5701, { text: message })
}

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
    fail(`${at} ${shown(value)} is not ${what} (${list(allowed)})`)
  return value as T
}

function checkBoolean(value: unknown, at: string): boolean {
  if (typeof value !== "boolean") fail(`${at} must be a boolean (got ${shown(value)})`)
  return value
}

/** The keys of `FontDefaults` in `input`, checked; `at` is `fonts.defaults` or `fonts.families[<i>]`. */
function resolveDefaultKeys(input: Record<string, unknown>, at: string): Partial<FontDefaults> {
  const out: Partial<FontDefaults> = {}
  if (input.weights !== undefined) {
    if (!Array.isArray(input.weights))
      fail(`${at}.weights must be an array of CSS weights (got ${shown(input.weights)})`)
    input.weights.forEach((weight, i) => {
      if (!isCssWeight(weight))
        fail(`${at}.weights[${i}] must be a CSS weight, 1 to 1000, or a range such as "100 900" (got ${shown(weight)})`)
    })
    out.weights = [...input.weights] as FontWeight[]
  }
  if (input.styles !== undefined) {
    if (!Array.isArray(input.styles)) fail(`${at}.styles must be an array of styles (got ${shown(input.styles)})`)
    out.styles = input.styles.map((style, i) => oneOf<FontStyle>(style, STYLES, `${at}.styles[${i}]`, "a style"))
  }
  if (input.subsets !== undefined) {
    if (!Array.isArray(input.subsets))
      fail(`${at}.subsets must be an array of subset names (got ${shown(input.subsets)})`)
    if (!input.subsets.length) fail(`${at}.subsets must list at least one subset`)
    input.subsets.forEach((subset, i) => {
      if (typeof subset !== "string" || subset === "")
        fail(`${at}.subsets[${i}] must be a subset name (got ${shown(subset)})`)
    })
    out.subsets = [...(input.subsets as string[])]
  }
  if (input.display !== undefined)
    out.display = oneOf<FontDisplay>(input.display, DISPLAYS, `${at}.display`, "a font-display value")
  if (input.formats !== undefined) {
    if (!Array.isArray(input.formats))
      fail(`${at}.formats must be an array of font formats (got ${shown(input.formats)})`)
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
  if (!isObject(input)) return fail(`fonts.providers must be an object (got ${shown(input)})`)
  for (const [name, value] of Object.entries(input)) {
    const at = `fonts.providers.${name}`
    if (value === false) {
      out.disabled.add(name)
    } else if (typeof value === "string") {
      const file = resolveConfigPath(ctx, value)
      if (!ctx.exists(file)) fail(`${at} ${JSON.stringify(value)} does not exist`)
      let exported: unknown
      try {
        exported = await ctx.load(file)
      } catch (error) {
        fail(
          `${at} ${JSON.stringify(value)} could not be loaded: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
      if (!isObject(exported) || typeof exported.name !== "string" || typeof exported.resolveFont !== "function") {
        fail(`${at} ${JSON.stringify(value)} must default-export { name, resolveFont } (got ${shown(exported)})`)
      }
      if (exported.name !== name)
        fail(
          `${at} ${JSON.stringify(value)} exports name ${JSON.stringify(exported.name)}; the key and the name must match`,
        )
      out.custom[name] = exported as unknown as FontProvider
    } else if (isObject(value) && Object.keys(value).every((key) => key === "options")) {
      const options = value.options
      if (options !== undefined && !isObject(options)) fail(`${at}.options must be an object (got ${shown(options)})`)
      if (options) out.providerOptions[name] = options
      if (name === "adobe" && (typeof options?.id !== "string" || options.id === ""))
        fail("fonts.providers.adobe.options.id is required (the Adobe Fonts kit id)")
    } else {
      fail(`${at} must be false, a file path or { options } (got ${shown(value)})`)
    }
  }
  return out
}

function resolveFallbacks(input: unknown): false | Record<string, string[]> {
  if (input === undefined) return { ...FALLBACKS }
  if (input === false) return false
  if (!isObject(input))
    return fail(`fonts.fallbacks must be false or an object of system font lists (got ${shown(input)})`)
  const out = { ...FALLBACKS }
  for (const [generic, fonts] of Object.entries(input)) {
    if (!Array.isArray(fonts)) fail(`fonts.fallbacks.${generic} must be an array of system fonts (got ${shown(fonts)})`)
    fonts.forEach((font, i) => {
      if (typeof font !== "string" || !FALLBACK_SYSTEM_FONTS.includes(font))
        fail(`fonts.fallbacks.${generic}[${i}] ${shown(font)} has no metrics here (${list(FALLBACK_SYSTEM_FONTS)})`)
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
  if (!Array.isArray(input)) return fail(`fonts.families must be an array (got ${shown(input)})`)
  const seen = new Set<string>()
  return input.map((entry: unknown, index) => {
    const at = `fonts.families[${index}]`
    if (!isObject(entry)) return fail(`${at} must be an object (got ${shown(entry)})`)
    for (const key of Object.keys(entry))
      if (!FAMILY_KEYS.includes(key)) fail(`${at}.${key} is not an option; use ${list(FAMILY_KEYS)}`)
    const { name } = entry
    if (typeof name !== "string" || name.trim() === "")
      fail(`${at}.name must be a non-empty string (got ${shown(name)})`)
    const key = name.trim().toLowerCase()
    if (seen.has(key)) fail(`${at} ${JSON.stringify(name)} is listed twice; merge the entries`)
    seen.add(key)
    if (
      entry.provider !== undefined &&
      (typeof entry.provider !== "string" || (entry.provider !== "none" && !providerNames.has(entry.provider)))
    ) {
      fail(`${at}.provider ${shown(entry.provider)} is not "none", a built-in provider or a key of fonts.providers`)
    }
    if (entry.provider === "adobe" && !adobeId)
      fail("fonts.providers.adobe.options.id is required (the Adobe Fonts kit id)")
    if (entry.src !== undefined && entry.provider !== undefined)
      fail(`${at} sets src and provider; src means no provider is asked`)
    let src: string[] | undefined
    if (entry.src !== undefined) {
      const given = typeof entry.src === "string" ? [entry.src] : entry.src
      if (!Array.isArray(given) || !given.length || given.some((file) => typeof file !== "string" || file === "")) {
        fail(`${at}.src must be a file path or a list of file paths (got ${shown(entry.src)})`)
      }
      src = (given as string[]).map((file) => {
        const path = resolveConfigPath(ctx, file)
        if (!ctx.exists(path)) fail(`${at}.src ${JSON.stringify(file)} does not exist`)
        return path
      })
    }
    if (entry.glyphs !== undefined && typeof entry.glyphs !== "string")
      fail(`${at}.glyphs must be a string (got ${shown(entry.glyphs)})`)
    if (entry.global !== undefined) checkBoolean(entry.global, `${at}.global`)
    for (const descriptor of ["unicodeRange", "stretch", "featureSettings", "variationSettings"]) {
      if (entry[descriptor] !== undefined && typeof entry[descriptor] !== "string")
        fail(`${at}.${descriptor} must be a string (got ${shown(entry[descriptor])})`)
    }
    const own = resolveDefaultKeys(entry, at)
    if (src && own.weights && own.weights.length > src.length)
      fail(
        `${at}.weights lists ${own.weights.length} weights for ${src.length} src file${src.length === 1 ? "" : "s"}; list one weight per file`,
      )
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
      fail(
        `fonts.priority[${i}] ${shown(name)} is not a provider (${list(BUILT_IN_PROVIDERS)}, or a key of fonts.providers)`,
      )
  })
}

/** Checks the `fonts` config key and fills in its defaults; the first wrong value throws a message naming its key. */
export async function resolveOptions(input: unknown, ctx: OptionsContext): Promise<ResolvedFontsOptions> {
  const given = input ?? {}
  if (!isObject(given)) return fail(`fonts must be an object (got ${shown(given)})`)
  for (const key of Object.keys(given))
    if (!OPTION_KEYS.includes(key)) fail(`fonts.${key} is not an option; use ${list(OPTION_KEYS)}`)
  const enabled = given.enabled === undefined ? true : checkBoolean(given.enabled, "fonts.enabled")
  const providers = await resolveProviders(given.providers, ctx)
  const providerNames = new Set([
    ...BUILT_IN_PROVIDERS,
    ...Object.keys(isObject(given.providers) ? given.providers : {}),
  ])
  let priority = [...BUILT_IN_PROVIDERS]
  if (given.priority !== undefined) {
    if (!Array.isArray(given.priority))
      fail(`fonts.priority must be an array of provider names (got ${shown(given.priority)})`)
    given.priority.forEach((name, i) => {
      if (typeof name !== "string") fail(`fonts.priority[${i}] ${shown(name)} is not a provider name`)
    })
    priority = [...(given.priority as string[])]
  }
  let defaults = DEFAULTS
  if (given.defaults !== undefined) {
    if (!isObject(given.defaults)) fail(`fonts.defaults must be an object (got ${shown(given.defaults)})`)
    for (const key of Object.keys(given.defaults))
      if (!DEFAULT_KEYS.includes(key)) fail(`fonts.defaults.${key} is not an option; use ${list(DEFAULT_KEYS)}`)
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
    fail(`fonts.processCSSVariables must be true, false or "font-prefixed-only" (got ${shown(css)})`)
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
