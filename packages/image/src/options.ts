import { resolve } from "node:path"
import { checkDomain } from "./domains.ts"
import { planSizes, type SizesInput } from "./runtime/sizes.ts"
import type {
  ImageFit,
  ImageFormat,
  ImageModifiers,
  ImagePreset,
  ResolvedImageOptions,
  ResolvedProvider,
} from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6001 } from "./diagnostics/HAMUR_E6001.ts"

export const BUILT_IN_PROVIDERS: readonly string[] = [
  "hamur",
  "none",
  "vercel",
  "netlify",
  "cloudflare",
  "cloudinary",
  "imgix",
  "imagekit",
  "cloudflareImages",
  "bunny",
  "fastly",
  "sanity",
  "storyblok",
  "contentful",
  "strapi",
  "supabase",
  "uploadcare",
  "twicpics",
  "imgproxy",
  "weserv",
  "ipx",
  "glide",
  "gumlet",
  "hygraph",
  "imageengine",
  "picsum",
  "prepr",
  "prismic",
  "shopify",
  "sirv",
  "strapi5",
  "umbraco",
  "unsplash",
  "wagtail",
  "edgeonePages",
  "netlifyLargeMedia",
  "aliyun",
  "awsAmplify",
  "builderio",
  "caisy",
  "cloudimage",
  "directus",
  "filerobot",
  "flyimg",
  "github",
]
export const DEFAULT_SCREENS: Record<string, number> = { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 }
export const DEFAULT_DENSITIES: number[] = [1, 2]
export const SMALL_WIDTHS: number[] = [64, 128, 256, 384]
export const DEFAULT_MAX_PIXELS = 50_000_000
export const DEFAULT_MAX_BYTES = 26_214_400
export const DEFAULT_ENDPOINT_PATH = "/_hamur/image/"
export const DEFAULT_MAX_AGE = 3600

const FORMATS: readonly ImageFormat[] = ["avif", "webp", "jpeg", "png"]
const FITS: readonly ImageFit[] = ["cover", "contain", "fill", "inside", "outside"]
const TOP_KEYS = [
  "provider",
  "providers",
  "presets",
  "screens",
  "densities",
  "widths",
  "format",
  "quality",
  "domains",
  "alias",
  "dir",
  "maxPixels",
  "maxBytes",
  "prerender",
  "sources",
  "endpoint",
]
const SECRET_OPTIONS = ["key", "secret", "salt"]
const MAX_WIDTH = 16384
const SCREEN_NAME = /^[a-z0-9]+$/i
const HEX_COLOR = /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

export interface ResolveEnvironment {
  rootDir: string
  /** The app's `public/` and each layer's, highest priority first. */
  publicDirs: string[]
  exists(path: string): boolean
}

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6001, { text: message })
}

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isInteger = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max

function onlyKeys(at: string, value: Record<string, unknown>, keys: string[]): void {
  for (const key of Object.keys(value))
    if (!keys.includes(key)) fail(`${at} has no ${JSON.stringify(key)} (it takes: ${keys.join(", ")})`)
}

function positive(at: string, value: unknown, fallback: number): number {
  if (value === undefined) return fallback
  if (!isInteger(value)) fail(`${at} must be a positive integer (got ${shown(value)})`)
  return value
}

function checkModifiers(at: string, value: unknown): ImageModifiers {
  if (!isObject(value)) return fail(`${at} must be an object (got ${shown(value)})`)
  for (const key of ["width", "height"]) {
    if (value[key] !== undefined && !isInteger(value[key], MAX_WIDTH))
      fail(`${at}.${key} must be a positive integer up to ${MAX_WIDTH} (got ${shown(value[key])})`)
  }
  if (value.quality !== undefined && !isInteger(value.quality, 100))
    fail(`${at}.quality must be an integer from 1 to 100 (got ${shown(value.quality)})`)
  if (value.fit !== undefined && !FITS.includes(value.fit as ImageFit))
    fail(`${at}.fit must be one of ${FITS.join(", ")} (got ${shown(value.fit)})`)
  if (value.format !== undefined && !FORMATS.includes(value.format as ImageFormat))
    fail(`${at}.format must be one of ${FORMATS.join(", ")} (got ${shown(value.format)})`)
  if (value.rotate !== undefined && ![90, 180, 270].includes(value.rotate as number))
    fail(`${at}.rotate must be 90, 180 or 270 (got ${shown(value.rotate)})`)
  for (const key of ["flip", "flop"])
    if (value[key] !== undefined && typeof value[key] !== "boolean")
      fail(`${at}.${key} must be true or false (got ${shown(value[key])})`)
  if (value.background !== undefined && !(typeof value.background === "string" && HEX_COLOR.test(value.background)))
    fail(`${at}.background must be a hex colour such as "#ffffff" (got ${shown(value.background)})`)
  if (value.blur !== undefined && !(typeof value.blur === "number" && Number.isFinite(value.blur) && value.blur > 0))
    fail(`${at}.blur must be a positive number (got ${shown(value.blur)})`)
  return value as ImageModifiers
}

function resolveScreens(input: unknown): Record<string, number> {
  if (input === undefined) return { ...DEFAULT_SCREENS }
  if (!isObject(input)) return fail(`image.screens must be an object (got ${shown(input)})`)
  const screens: Record<string, number> = { ...DEFAULT_SCREENS }
  for (const [name, value] of Object.entries(input)) {
    if (!SCREEN_NAME.test(name)) fail(`image.screens key ${JSON.stringify(name)} must match /^[a-z0-9]+$/i`)
    if (!isInteger(value)) fail(`image.screens.${name} must be a positive integer (got ${shown(value)})`)
    screens[name] = value
  }
  return screens
}

function resolveDensities(input: unknown, at = "image.densities"): number[] {
  if (input === undefined) return [...DEFAULT_DENSITIES]
  if (!Array.isArray(input)) return fail(`${at} must be an array of numbers from 1 to 4 (got ${shown(input)})`)
  if (!input.length) fail(`${at} must list at least one density`)
  for (const density of input)
    if (typeof density !== "number" || !(density >= 1 && density <= 4))
      fail(`${at} must be numbers from 1 to 4 (got ${shown(density)})`)
  return [...new Set(input as number[])].sort((a, b) => a - b)
}

function resolveWidths(input: unknown, screens: Record<string, number>, densities: number[]): number[] {
  if (input === undefined) {
    const widths = new Set<number>(SMALL_WIDTHS)
    for (const screen of Object.values(screens))
      for (const density of densities) widths.add(Math.round(screen * density))
    return [...widths].sort((a, b) => a - b)
  }
  if (!Array.isArray(input) || !input.length)
    return fail(`image.widths must be positive integers up to ${MAX_WIDTH} (got ${shown(input)})`)
  for (const width of input)
    if (!isInteger(width, MAX_WIDTH))
      fail(`image.widths must be positive integers up to ${MAX_WIDTH} (got ${shown(width)})`)
  return [...new Set(input as number[])].sort((a, b) => a - b)
}

function resolveFormat(input: unknown): ImageFormat[] {
  if (input === undefined) return ["webp"]
  if (!Array.isArray(input)) return fail(`image.format must be an array of output formats (got ${shown(input)})`)
  if (!input.length) fail("image.format must list at least one format")
  input.forEach((format, i) => {
    if (!FORMATS.includes(format))
      fail(`image.format[${i}] ${shown(format)} is not an output format (${FORMATS.join(", ")})`)
  })
  return [...input] as ImageFormat[]
}

function resolveDomains(input: unknown): string[] {
  if (input === undefined) return []
  if (!Array.isArray(input)) return fail(`image.domains must be an array of host or URL patterns (got ${shown(input)})`)
  input.forEach((pattern, i) => {
    const kind = typeof pattern === "string" ? checkDomain(pattern) : "invalid"
    if (kind === "invalid") fail(`image.domains[${i}] ${shown(pattern)} is not a host or URL pattern`)
    if (kind === "every") fail(`image.domains[${i}] ${shown(pattern)} allows every host; name the hosts`)
  })
  return [...input] as string[]
}

function resolveAlias(input: unknown): Record<string, string> {
  if (input === undefined) return {}
  if (!isObject(input)) return fail(`image.alias must be an object (got ${shown(input)})`)
  for (const [key, target] of Object.entries(input)) {
    if (!key.startsWith("/")) fail(`image.alias key ${JSON.stringify(key)} must start with "/"`)
    let url: URL | undefined
    try {
      url = typeof target === "string" ? new URL(target) : undefined
    } catch {}
    if (url === undefined || (url.protocol !== "http:" && url.protocol !== "https:"))
      fail(`image.alias[${JSON.stringify(key)}] ${shown(target)} must be an http or https URL`)
    if (url.search !== "" || url.hash !== "" || url.username !== "" || url.password !== "") {
      fail(
        `image.alias[${JSON.stringify(key)}] ${shown(target)} must not hold a query string, a fragment or credentials`,
      )
    }
  }
  return { ...input } as Record<string, string>
}

function resolveProviders(input: unknown, env: ResolveEnvironment): Record<string, ResolvedProvider> {
  if (input === undefined) return {}
  if (!isObject(input)) return fail(`image.providers must be an object (got ${shown(input)})`)
  const providers: Record<string, ResolvedProvider> = {}
  for (const [key, entry] of Object.entries(input)) {
    const at = `image.providers.${key}`
    if (!isObject(entry)) return fail(`${at} must be an object (got ${shown(entry)})`)
    onlyKeys(at, entry, ["provider", "options", "modifiers"])
    const modifiers = entry.modifiers === undefined ? undefined : checkModifiers(`${at}.modifiers`, entry.modifiers)
    const own = modifiers === undefined ? {} : { modifiers }
    const options = entry.options ?? {}
    if (!isObject(options)) return fail(`${at}.options must be an object (got ${shown(options)})`)
    for (const name of SECRET_OPTIONS) {
      if (Object.hasOwn(options, name))
        fail(`${at}.options.${name} would be sent to every browser; signed URLs are not supported`)
    }
    const named = entry.provider
    if (named !== undefined && typeof named !== "string") fail(`${at}.provider must be a string (got ${shown(named)})`)
    const provider = (named ?? key) as string
    if (named !== undefined && /^\.{0,2}\/|\.[cm]?[jt]s$/.test(named)) {
      if (!env.exists(resolve(env.rootDir, named))) fail(`${at}.provider ${shown(named)} does not exist`)
      providers[key] = { file: named, options, ...own }
    } else if (BUILT_IN_PROVIDERS.includes(provider)) {
      providers[key] = { builtIn: provider, options, ...own }
    } else {
      fail(
        named === undefined
          ? `${at}.provider is required: ${JSON.stringify(key)} is not a built-in provider`
          : `${at}.provider ${shown(named)} is not a built-in provider or a file path`,
      )
    }
  }
  return providers
}

function resolvePresets(
  input: unknown,
  providers: Record<string, ResolvedProvider>,
  screens: Record<string, number>,
): Record<string, ImagePreset> {
  if (input === undefined) return {}
  if (!isObject(input)) return fail(`image.presets must be an object (got ${shown(input)})`)
  const presets: Record<string, ImagePreset> = {}
  for (const [name, entry] of Object.entries(input)) {
    const at = `image.presets.${name}`
    if (!isObject(entry)) return fail(`${at} must be an object (got ${shown(entry)})`)
    onlyKeys(at, entry, ["provider", "modifiers", "sizes", "densities"])
    const provider = entry.provider
    if (
      provider !== undefined &&
      !(typeof provider === "string" && (BUILT_IN_PROVIDERS.includes(provider) || Object.hasOwn(providers, provider)))
    ) {
      fail(`${at}.provider ${shown(provider)} is not "hamur", "none", a built-in provider or a key of image.providers`)
    }
    const modifiers = checkModifiers(`${at}.modifiers`, entry.modifiers ?? {})
    const sizes = entry.sizes
    if (sizes !== undefined) {
      if (typeof sizes !== "string" && !isObject(sizes))
        fail(`${at}.sizes must be a string or an object (got ${shown(sizes)})`)
      try {
        planSizes(sizes as SizesInput, screens)
      } catch (error) {
        fail(`${at}.${(error as DiagnosticError).text.replace(/^image: /, "")}`)
      }
    }
    presets[name] = {
      ...(provider === undefined ? {} : { provider: provider as string }),
      modifiers,
      ...(sizes === undefined ? {} : { sizes: sizes as SizesInput }),
      ...(entry.densities === undefined ? {} : { densities: resolveDensities(entry.densities, `${at}.densities`) }),
    }
  }
  return presets
}

function resolveSources(input: unknown): ResolvedImageOptions["sources"] {
  if (input === undefined) return {}
  if (!isObject(input)) return fail(`image.sources must be an object (got ${shown(input)})`)
  onlyKeys("image.sources", input, ["blob"])
  if (input.blob === undefined) return {}
  const blob = input.blob
  if (!isObject(blob)) return fail(`image.sources.blob must be an object (got ${shown(blob)})`)
  onlyKeys("image.sources.blob", blob, ["prefix"])
  const prefix = blob.prefix
  if (!(typeof prefix === "string" && prefix.startsWith("/") && prefix.endsWith("/"))) {
    fail(`image.sources.blob.prefix ${shown(prefix)} must start and end with "/"`)
  }
  if (prefix === "/")
    fail('image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/"')
  if (prefix.startsWith("/_hamur/"))
    fail(`image.sources.blob.prefix ${shown(prefix)} is below /_hamur/, where Hamur serves its own files`)
  return { blob: { prefix } }
}

function resolveEndpoint(input: unknown): ResolvedImageOptions["endpoint"] {
  if (input === undefined) return { path: DEFAULT_ENDPOINT_PATH, maxAge: DEFAULT_MAX_AGE }
  if (!isObject(input)) return fail(`image.endpoint must be an object (got ${shown(input)})`)
  onlyKeys("image.endpoint", input, ["path", "maxAge"])
  const path = input.path ?? DEFAULT_ENDPOINT_PATH
  if (!(typeof path === "string" && /^\/(?:[A-Za-z0-9._~-]+\/)+$/.test(path)))
    fail(`image.endpoint.path ${shown(path)} must start and end with "/" and hold only path segments`)
  if (path !== DEFAULT_ENDPOINT_PATH && path.startsWith("/_hamur/"))
    fail(`image.endpoint.path ${shown(path)} is below /_hamur/, where Hamur serves its own files`)
  const maxAge = input.maxAge ?? DEFAULT_MAX_AGE
  if (!(typeof maxAge === "number" && Number.isInteger(maxAge) && maxAge >= 0))
    fail(`image.endpoint.maxAge must be a whole number of seconds (got ${shown(maxAge)})`)
  return { path: path as string, maxAge: maxAge as number }
}

/** The `image` key checked, with the defaults; every load error names the key. */
export function resolveOptions(input: unknown, env: ResolveEnvironment): ResolvedImageOptions {
  if (input !== undefined && !isObject(input)) fail(`image must be an object (got ${shown(input)})`)
  const image = input ?? {}
  onlyKeys("image", image, TOP_KEYS)
  const providers = resolveProviders(image.providers, env)
  const provider = image.provider ?? "auto"
  if (!(
    typeof provider === "string" &&
    (provider === "auto" || BUILT_IN_PROVIDERS.includes(provider) || Object.hasOwn(providers, provider))
  )) {
    fail(
      `image.provider ${shown(provider)} is not "auto", "hamur", "none", a built-in provider or a key of image.providers`,
    )
  }
  const screens = resolveScreens(image.screens)
  const presets = resolvePresets(image.presets, providers, screens)
  const densities = resolveDensities(image.densities)
  const widths = resolveWidths(image.widths, screens, densities)
  const format = resolveFormat(image.format)
  if (image.quality !== undefined && !isInteger(image.quality, 100))
    fail(`image.quality must be an integer from 1 to 100 (got ${shown(image.quality)})`)
  const domains = resolveDomains(image.domains)
  const alias = resolveAlias(image.alias)
  let dirs = env.publicDirs
  const dir = image.dir
  if (dir !== undefined) {
    if (typeof dir !== "string" || !env.exists(resolve(env.rootDir, dir)))
      fail(`image.dir ${shown(dir)} does not exist`)
    dirs = [resolve(env.rootDir, dir)]
  }
  const maxPixels = positive("image.maxPixels", image.maxPixels, DEFAULT_MAX_PIXELS)
  const maxBytes = positive("image.maxBytes", image.maxBytes, DEFAULT_MAX_BYTES)
  const prerender = image.prerender ?? []
  if (!Array.isArray(prerender)) fail(`image.prerender must be an array of paths (got ${shown(prerender)})`)
  ;(prerender as unknown[]).forEach((path, i) => {
    if (!(typeof path === "string" && path.startsWith("/")))
      fail(`image.prerender[${i}] ${shown(path)} must start with "/"`)
  })
  const sources = resolveSources(image.sources)
  const endpoint = resolveEndpoint(image.endpoint)
  return {
    provider,
    providers,
    presets,
    screens,
    densities,
    widths,
    format,
    ...(image.quality === undefined ? {} : { quality: image.quality as number }),
    domains,
    alias,
    dirs,
    maxPixels,
    maxBytes,
    prerender: [...(prerender as string[])],
    sources,
    endpoint,
  }
}
