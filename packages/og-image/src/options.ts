import type { OgImageOptions } from "./index.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6101 } from "./diagnostics/HAMUR_E6101.ts"

export interface ResolvedOgImageOptions {
  template: string
  width: number
  height: number
  prerender: boolean
  runtime: false | { cloudflare?: string; bun?: boolean }
  fonts: string[]
  emoji: "noto" | false
}

const KEYS = ["template", "width", "height", "prerender", "runtime", "fonts", "emoji"]
const RUNTIME_KEYS = ["cloudflare", "bun"]
export const MAX_SIDE = 16384
export const TEMPLATE_NAME = /^[A-Z][A-Za-z0-9]*$/

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

export const isSide = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_SIDE

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6101, { text: message })
}

/** `ogImage` with its defaults; the first wrong value throws. */
export function resolveOptions(input: unknown): ResolvedOgImageOptions {
  if (input === undefined) input = {}
  if (!isObject(input)) fail(`ogImage must be an object (got ${show(input)})`)
  for (const key of Object.keys(input)) if (!KEYS.includes(key)) fail(`ogImage.${key} is not an option`)
  const options = input as OgImageOptions
  if (options.template !== undefined && typeof options.template !== "string")
    fail(`ogImage.template must be a template name such as "Default" (got ${show(options.template)})`)
  for (const key of ["width", "height"] as const) {
    if (options[key] !== undefined && !isSide(options[key]))
      fail(`ogImage.${key} must be an integer from 1 to ${MAX_SIDE} (got ${show(options[key])})`)
  }
  if (options.prerender !== undefined && typeof options.prerender !== "boolean")
    fail(`ogImage.prerender must be a boolean (got ${show(options.prerender)})`)
  const runtime = options.runtime
  if (runtime !== undefined && runtime !== false) {
    if (!isObject(runtime)) fail(`ogImage.runtime must be false or { cloudflare?, bun? } (got ${show(runtime)})`)
    for (const key of Object.keys(runtime))
      if (!RUNTIME_KEYS.includes(key)) fail(`ogImage.runtime.${key} is not an option`)
    if (
      runtime.cloudflare !== undefined &&
      !(typeof runtime.cloudflare === "string" && /^[A-Za-z_$][\w$]*$/.test(runtime.cloudflare))
    )
      fail(`ogImage.runtime.cloudflare must be a binding name (got ${show(runtime.cloudflare)})`)
    if (runtime.bun !== undefined && typeof runtime.bun !== "boolean")
      fail(`ogImage.runtime.bun must be a boolean (got ${show(runtime.bun)})`)
  }
  const fonts = options.fonts
  if (fonts !== undefined) {
    if (!Array.isArray(fonts)) fail(`ogImage.fonts must be an array of "<family>:<weight>" (got ${show(fonts)})`)
    fonts.forEach((font, index) => {
      if (typeof font !== "string" || !/^[^:]+:\d{3}$/.test(font))
        fail(`ogImage.fonts[${index}] ${show(font)} must be "<family>:<weight>" such as "Inter:400"`)
    })
  }
  if (options.emoji !== undefined && options.emoji !== "noto" && options.emoji !== false)
    fail(`ogImage.emoji must be "noto" or false (got ${show(options.emoji)})`)
  return {
    template: options.template ?? "Default",
    width: options.width ?? 1200,
    height: options.height ?? 630,
    prerender: options.prerender ?? true,
    runtime:
      runtime === undefined || runtime === false
        ? false
        : {
            ...(runtime.cloudflare === undefined ? {} : { cloudflare: runtime.cloudflare }),
            ...(runtime.bun === undefined ? {} : { bun: runtime.bun }),
          },
    fonts: fonts ?? [],
    emoji: options.emoji ?? "noto",
  }
}

const BUN_PRESETS = ["bun", "bun-compile"]
const CLOUDFLARE_PRESETS = ["cloudflare", "cloudflare-pages"]
const isStaticPreset = (preset: string): boolean =>
  preset === "static" || preset.endsWith("-static") || preset === "github-pages" || preset === "gitlab-pages"

/** The run-time rasteriser of the preset under `ogImage.runtime`; `undefined` where the route answers SVG, and the run-time URLs end `.svg`. */
export function runtimeRasteriser(
  runtime: ResolvedOgImageOptions["runtime"],
  preset: string,
): "webview" | "cloudflare" | undefined {
  if (runtime === false) return undefined
  if (runtime.bun === true && BUN_PRESETS.includes(preset)) return "webview"
  if (runtime.cloudflare !== undefined && CLOUDFLARE_PRESETS.includes(preset)) return "cloudflare"
  return undefined
}

/** What a build logs once about `ogImage.runtime` on its preset. */
export function runtimeWarnings(runtime: ResolvedOgImageOptions["runtime"], preset: string): string[] {
  if (runtime === false) return []
  if (isStaticPreset(preset)) return ["[og-image] ogImage.runtime has no effect on the static preset"]
  const warnings: string[] = []
  if (runtime.cloudflare !== undefined && !CLOUDFLARE_PRESETS.includes(preset))
    warnings.push(`[og-image] ogImage.runtime.cloudflare has no effect on preset ${JSON.stringify(preset)}`)
  if (runtime.bun === true && !BUN_PRESETS.includes(preset))
    warnings.push(`[og-image] ogImage.runtime.bun has no effect on preset ${JSON.stringify(preset)}`)
  if (!runtimeRasteriser(runtime, preset))
    warnings.push(
      `[og-image] preset ${JSON.stringify(preset)} has no browser at run time; pages rendered there get SVG images, which Facebook, X and LinkedIn do not show`,
    )
  return warnings
}
