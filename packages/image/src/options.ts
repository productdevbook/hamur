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
import { HAMUR_E6025 } from "./diagnostics/HAMUR_E6025.ts"
import { HAMUR_E6026 } from "./diagnostics/HAMUR_E6026.ts"
import { HAMUR_E6027 } from "./diagnostics/HAMUR_E6027.ts"
import { HAMUR_E6028 } from "./diagnostics/HAMUR_E6028.ts"
import { HAMUR_E6029 } from "./diagnostics/HAMUR_E6029.ts"
import { HAMUR_E6030 } from "./diagnostics/HAMUR_E6030.ts"
import { HAMUR_E6031 } from "./diagnostics/HAMUR_E6031.ts"
import { HAMUR_E6032 } from "./diagnostics/HAMUR_E6032.ts"
import { HAMUR_E6033 } from "./diagnostics/HAMUR_E6033.ts"
import { HAMUR_E6034 } from "./diagnostics/HAMUR_E6034.ts"
import { HAMUR_E6035 } from "./diagnostics/HAMUR_E6035.ts"
import { HAMUR_E6036 } from "./diagnostics/HAMUR_E6036.ts"
import { HAMUR_E6037 } from "./diagnostics/HAMUR_E6037.ts"
import { HAMUR_E6038 } from "./diagnostics/HAMUR_E6038.ts"
import { HAMUR_E6039 } from "./diagnostics/HAMUR_E6039.ts"
import { HAMUR_E6040 } from "./diagnostics/HAMUR_E6040.ts"
import { HAMUR_E6041 } from "./diagnostics/HAMUR_E6041.ts"
import { HAMUR_E6042 } from "./diagnostics/HAMUR_E6042.ts"
import { HAMUR_E6043 } from "./diagnostics/HAMUR_E6043.ts"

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
    if (!keys.includes(key))
      throw new DiagnosticError(HAMUR_E6027, { subject: at, name: JSON.stringify(key), allowed: keys.join(", ") })
}

function positive(at: string, value: unknown, fallback: number): number {
  if (value === undefined) return fallback
  if (!isInteger(value))
    throw new DiagnosticError(HAMUR_E6001, { subject: at, expected: "a positive integer", shown: shown(value) })
  return value
}

function checkModifiers(at: string, value: unknown): ImageModifiers {
  if (!isObject(value))
    throw new DiagnosticError(HAMUR_E6001, { subject: at, expected: "an object", shown: shown(value) })
  for (const key of ["width", "height"]) {
    if (value[key] !== undefined && !isInteger(value[key], MAX_WIDTH))
      throw new DiagnosticError(HAMUR_E6001, {
        subject: `${at}.${key}`,
        expected: `a positive integer up to ${MAX_WIDTH}`,
        shown: shown(value[key]),
      })
  }
  if (value.quality !== undefined && !isInteger(value.quality, 100))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: `${at}.quality`,
      expected: "an integer from 1 to 100",
      shown: shown(value.quality),
    })
  if (value.fit !== undefined && !FITS.includes(value.fit as ImageFit))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: `${at}.fit`,
      expected: `one of ${FITS.join(", ")}`,
      shown: shown(value.fit),
    })
  if (value.format !== undefined && !FORMATS.includes(value.format as ImageFormat))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: `${at}.format`,
      expected: `one of ${FORMATS.join(", ")}`,
      shown: shown(value.format),
    })
  if (value.rotate !== undefined && ![90, 180, 270].includes(value.rotate as number))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: `${at}.rotate`,
      expected: "90, 180 or 270",
      shown: shown(value.rotate),
    })
  for (const key of ["flip", "flop"])
    if (value[key] !== undefined && typeof value[key] !== "boolean")
      throw new DiagnosticError(HAMUR_E6001, {
        subject: `${at}.${key}`,
        expected: "true or false",
        shown: shown(value[key]),
      })
  if (value.background !== undefined && !(typeof value.background === "string" && HEX_COLOR.test(value.background)))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: `${at}.background`,
      expected: 'a hex colour such as "#ffffff"',
      shown: shown(value.background),
    })
  if (value.blur !== undefined && !(typeof value.blur === "number" && Number.isFinite(value.blur) && value.blur > 0))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: `${at}.blur`,
      expected: "a positive number",
      shown: shown(value.blur),
    })
  return value as ImageModifiers
}

function resolveScreens(input: unknown): Record<string, number> {
  if (input === undefined) return { ...DEFAULT_SCREENS }
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.screens", expected: "an object", shown: shown(input) })
  const screens: Record<string, number> = { ...DEFAULT_SCREENS }
  for (const [name, value] of Object.entries(input)) {
    if (!SCREEN_NAME.test(name)) throw new DiagnosticError(HAMUR_E6028, { name: JSON.stringify(name) })
    if (!isInteger(value))
      throw new DiagnosticError(HAMUR_E6001, {
        subject: `image.screens.${name}`,
        expected: "a positive integer",
        shown: shown(value),
      })
    screens[name] = value
  }
  return screens
}

function resolveDensities(input: unknown, at = "image.densities"): number[] {
  if (input === undefined) return [...DEFAULT_DENSITIES]
  if (!Array.isArray(input))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: at,
      expected: "an array of numbers from 1 to 4",
      shown: shown(input),
    })
  if (!input.length) throw new DiagnosticError(HAMUR_E6029, { at })
  for (const density of input)
    if (typeof density !== "number" || !(density >= 1 && density <= 4))
      throw new DiagnosticError(HAMUR_E6001, { subject: at, expected: "numbers from 1 to 4", shown: shown(density) })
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
    throw new DiagnosticError(HAMUR_E6001, {
      subject: "image.widths",
      expected: `positive integers up to ${MAX_WIDTH}`,
      shown: shown(input),
    })
  for (const width of input)
    if (!isInteger(width, MAX_WIDTH))
      throw new DiagnosticError(HAMUR_E6001, {
        subject: "image.widths",
        expected: `positive integers up to ${MAX_WIDTH}`,
        shown: shown(width),
      })
  return [...new Set(input as number[])].sort((a, b) => a - b)
}

function resolveFormat(input: unknown): ImageFormat[] {
  if (input === undefined) return ["webp"]
  if (!Array.isArray(input))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: "image.format",
      expected: "an array of output formats",
      shown: shown(input),
    })
  if (!input.length) throw new DiagnosticError(HAMUR_E6030, {})
  input.forEach((format, i) => {
    if (!FORMATS.includes(format))
      throw new DiagnosticError(HAMUR_E6025, {
        subject: `image.format[${i}]`,
        value: shown(format),
        expected: `an output format (${FORMATS.join(", ")})`,
      })
  })
  return [...input] as ImageFormat[]
}

function resolveDomains(input: unknown): string[] {
  if (input === undefined) return []
  if (!Array.isArray(input))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: "image.domains",
      expected: "an array of host or URL patterns",
      shown: shown(input),
    })
  input.forEach((pattern, i) => {
    const kind = typeof pattern === "string" ? checkDomain(pattern) : "invalid"
    if (kind === "invalid")
      throw new DiagnosticError(HAMUR_E6025, {
        subject: `image.domains[${i}]`,
        value: shown(pattern),
        expected: "a host or URL pattern",
      })
    if (kind === "every") throw new DiagnosticError(HAMUR_E6031, { i, pattern: shown(pattern) })
  })
  return [...input] as string[]
}

function resolveAlias(input: unknown): Record<string, string> {
  if (input === undefined) return {}
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.alias", expected: "an object", shown: shown(input) })
  for (const [key, target] of Object.entries(input)) {
    if (!key.startsWith("/")) throw new DiagnosticError(HAMUR_E6032, { key: JSON.stringify(key) })
    let url: URL | undefined
    try {
      url = typeof target === "string" ? new URL(target) : undefined
    } catch {}
    if (url === undefined || (url.protocol !== "http:" && url.protocol !== "https:"))
      throw new DiagnosticError(HAMUR_E6033, {
        subject: `image.alias[${JSON.stringify(key)}]`,
        value: shown(target),
        expected: "an http or https URL",
      })
    if (url.search !== "" || url.hash !== "" || url.username !== "" || url.password !== "") {
      throw new DiagnosticError(HAMUR_E6034, { key: JSON.stringify(key), target: shown(target) })
    }
  }
  return { ...input } as Record<string, string>
}

function resolveProviders(input: unknown, env: ResolveEnvironment): Record<string, ResolvedProvider> {
  if (input === undefined) return {}
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.providers", expected: "an object", shown: shown(input) })
  const providers: Record<string, ResolvedProvider> = {}
  for (const [key, entry] of Object.entries(input)) {
    const at = `image.providers.${key}`
    if (!isObject(entry))
      throw new DiagnosticError(HAMUR_E6001, { subject: at, expected: "an object", shown: shown(entry) })
    onlyKeys(at, entry, ["provider", "options", "modifiers"])
    const modifiers = entry.modifiers === undefined ? undefined : checkModifiers(`${at}.modifiers`, entry.modifiers)
    const own = modifiers === undefined ? {} : { modifiers }
    const options = entry.options ?? {}
    if (!isObject(options))
      throw new DiagnosticError(HAMUR_E6001, { subject: `${at}.options`, expected: "an object", shown: shown(options) })
    for (const name of SECRET_OPTIONS) {
      if (Object.hasOwn(options, name)) throw new DiagnosticError(HAMUR_E6035, { at, name })
    }
    const named = entry.provider
    if (named !== undefined && typeof named !== "string")
      throw new DiagnosticError(HAMUR_E6001, { subject: `${at}.provider`, expected: "a string", shown: shown(named) })
    const provider = (named ?? key) as string
    if (named !== undefined && /^\.{0,2}\/|\.[cm]?[jt]s$/.test(named)) {
      if (!env.exists(resolve(env.rootDir, named)))
        throw new DiagnosticError(HAMUR_E6026, { subject: `${at}.provider`, value: shown(named) })
      providers[key] = { file: named, options, ...own }
    } else if (BUILT_IN_PROVIDERS.includes(provider)) {
      providers[key] = { builtIn: provider, options, ...own }
    } else {
      throw named === undefined
        ? new DiagnosticError(HAMUR_E6043, { at, key: JSON.stringify(key) })
        : new DiagnosticError(HAMUR_E6025, {
            subject: `${at}.provider`,
            value: shown(named),
            expected: "a built-in provider or a file path",
          })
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
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.presets", expected: "an object", shown: shown(input) })
  const presets: Record<string, ImagePreset> = {}
  for (const [name, entry] of Object.entries(input)) {
    const at = `image.presets.${name}`
    if (!isObject(entry))
      throw new DiagnosticError(HAMUR_E6001, { subject: at, expected: "an object", shown: shown(entry) })
    onlyKeys(at, entry, ["provider", "modifiers", "sizes", "densities"])
    const provider = entry.provider
    if (
      provider !== undefined &&
      !(typeof provider === "string" && (BUILT_IN_PROVIDERS.includes(provider) || Object.hasOwn(providers, provider)))
    ) {
      throw new DiagnosticError(HAMUR_E6025, {
        subject: `${at}.provider`,
        value: shown(provider),
        expected: '"hamur", "none", a built-in provider or a key of image.providers',
      })
    }
    const modifiers = checkModifiers(`${at}.modifiers`, entry.modifiers ?? {})
    const sizes = entry.sizes
    if (sizes !== undefined) {
      if (typeof sizes !== "string" && !isObject(sizes))
        throw new DiagnosticError(HAMUR_E6001, {
          subject: `${at}.sizes`,
          expected: "a string or an object",
          shown: shown(sizes),
        })
      try {
        planSizes(sizes as SizesInput, screens)
      } catch (error) {
        throw new DiagnosticError(HAMUR_E6036, { at, cause: (error as DiagnosticError).text.replace(/^image: /, "") })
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
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.sources", expected: "an object", shown: shown(input) })
  onlyKeys("image.sources", input, ["blob"])
  if (input.blob === undefined) return {}
  const blob = input.blob
  if (!isObject(blob))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.sources.blob", expected: "an object", shown: shown(blob) })
  onlyKeys("image.sources.blob", blob, ["prefix"])
  const prefix = blob.prefix
  if (!(typeof prefix === "string" && prefix.startsWith("/") && prefix.endsWith("/"))) {
    throw new DiagnosticError(HAMUR_E6037, { prefix: shown(prefix) })
  }
  if (prefix === "/") throw new DiagnosticError(HAMUR_E6038, {})
  if (prefix.startsWith("/_hamur/")) throw new DiagnosticError(HAMUR_E6039, { prefix: shown(prefix) })
  return { blob: { prefix } }
}

function resolveEndpoint(input: unknown): ResolvedImageOptions["endpoint"] {
  if (input === undefined) return { path: DEFAULT_ENDPOINT_PATH, maxAge: DEFAULT_MAX_AGE }
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image.endpoint", expected: "an object", shown: shown(input) })
  onlyKeys("image.endpoint", input, ["path", "maxAge"])
  const path = input.path ?? DEFAULT_ENDPOINT_PATH
  if (!(typeof path === "string" && /^\/(?:[A-Za-z0-9._~-]+\/)+$/.test(path)))
    throw new DiagnosticError(HAMUR_E6040, { path: shown(path) })
  if (path !== DEFAULT_ENDPOINT_PATH && path.startsWith("/_hamur/"))
    throw new DiagnosticError(HAMUR_E6041, { path: shown(path) })
  const maxAge = input.maxAge ?? DEFAULT_MAX_AGE
  if (!(typeof maxAge === "number" && Number.isInteger(maxAge) && maxAge >= 0))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: "image.endpoint.maxAge",
      expected: "a whole number of seconds",
      shown: shown(maxAge),
    })
  return { path: path as string, maxAge: maxAge as number }
}

/** The `image` key checked, with the defaults; every load error names the key. */
export function resolveOptions(input: unknown, env: ResolveEnvironment): ResolvedImageOptions {
  if (input !== undefined && !isObject(input))
    throw new DiagnosticError(HAMUR_E6001, { subject: "image", expected: "an object", shown: shown(input) })
  const image = input ?? {}
  onlyKeys("image", image, TOP_KEYS)
  const providers = resolveProviders(image.providers, env)
  const provider = image.provider ?? "auto"
  if (!(
    typeof provider === "string" &&
    (provider === "auto" || BUILT_IN_PROVIDERS.includes(provider) || Object.hasOwn(providers, provider))
  )) {
    throw new DiagnosticError(HAMUR_E6025, {
      subject: "image.provider",
      value: shown(provider),
      expected: '"auto", "hamur", "none", a built-in provider or a key of image.providers',
    })
  }
  const screens = resolveScreens(image.screens)
  const presets = resolvePresets(image.presets, providers, screens)
  const densities = resolveDensities(image.densities)
  const widths = resolveWidths(image.widths, screens, densities)
  const format = resolveFormat(image.format)
  if (image.quality !== undefined && !isInteger(image.quality, 100))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: "image.quality",
      expected: "an integer from 1 to 100",
      shown: shown(image.quality),
    })
  const domains = resolveDomains(image.domains)
  const alias = resolveAlias(image.alias)
  let dirs = env.publicDirs
  const dir = image.dir
  if (dir !== undefined) {
    if (typeof dir !== "string" || !env.exists(resolve(env.rootDir, dir)))
      throw new DiagnosticError(HAMUR_E6026, { subject: "image.dir", value: shown(dir) })
    dirs = [resolve(env.rootDir, dir)]
  }
  const maxPixels = positive("image.maxPixels", image.maxPixels, DEFAULT_MAX_PIXELS)
  const maxBytes = positive("image.maxBytes", image.maxBytes, DEFAULT_MAX_BYTES)
  const prerender = image.prerender ?? []
  if (!Array.isArray(prerender))
    throw new DiagnosticError(HAMUR_E6001, {
      subject: "image.prerender",
      expected: "an array of paths",
      shown: shown(prerender),
    })
  ;(prerender as unknown[]).forEach((path, i) => {
    if (!(typeof path === "string" && path.startsWith("/")))
      throw new DiagnosticError(HAMUR_E6042, { i, path: shown(path) })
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
