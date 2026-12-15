import type { OgImageOptions } from "./index.ts"
import { diagnostic, DiagnosticError } from "hamur/kit"
import { HAMUR_E6101 } from "./diagnostics/HAMUR_E6101.ts"
import { HAMUR_E6123 } from "./diagnostics/HAMUR_E6123.ts"
import { HAMUR_E6124 } from "./diagnostics/HAMUR_E6124.ts"
import { HAMUR_W6110 } from "./diagnostics/HAMUR_W6110.ts"
import { HAMUR_W6126 } from "./diagnostics/HAMUR_W6126.ts"
import { HAMUR_W6127 } from "./diagnostics/HAMUR_W6127.ts"
import { HAMUR_W6128 } from "./diagnostics/HAMUR_W6128.ts"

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

/** `ogImage` with its defaults; the first wrong value throws. */
export function resolveOptions(input: unknown): ResolvedOgImageOptions {
  if (input === undefined) input = {}
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6101, { subject: "ogImage", expected: "an object", shown: show(input) })
  for (const key of Object.keys(input))
    if (!KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6123, { subject: `ogImage.${key}` })
  const options = input as OgImageOptions
  if (options.template !== undefined && typeof options.template !== "string")
    throw new DiagnosticError(HAMUR_E6101, {
      subject: "ogImage.template",
      expected: 'a template name such as "Default"',
      shown: show(options.template),
    })
  for (const key of ["width", "height"] as const) {
    if (options[key] !== undefined && !isSide(options[key]))
      throw new DiagnosticError(HAMUR_E6101, {
        subject: `ogImage.${key}`,
        expected: `an integer from 1 to ${MAX_SIDE}`,
        shown: show(options[key]),
      })
  }
  if (options.prerender !== undefined && typeof options.prerender !== "boolean")
    throw new DiagnosticError(HAMUR_E6101, {
      subject: "ogImage.prerender",
      expected: "a boolean",
      shown: show(options.prerender),
    })
  const runtime = options.runtime
  if (runtime !== undefined && runtime !== false) {
    if (!isObject(runtime))
      throw new DiagnosticError(HAMUR_E6101, {
        subject: "ogImage.runtime",
        expected: "false or { cloudflare?, bun? }",
        shown: show(runtime),
      })
    for (const key of Object.keys(runtime))
      if (!RUNTIME_KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6123, { subject: `ogImage.runtime.${key}` })
    if (
      runtime.cloudflare !== undefined &&
      !(typeof runtime.cloudflare === "string" && /^[A-Za-z_$][\w$]*$/.test(runtime.cloudflare))
    )
      throw new DiagnosticError(HAMUR_E6101, {
        subject: "ogImage.runtime.cloudflare",
        expected: "a binding name",
        shown: show(runtime.cloudflare),
      })
    if (runtime.bun !== undefined && typeof runtime.bun !== "boolean")
      throw new DiagnosticError(HAMUR_E6101, {
        subject: "ogImage.runtime.bun",
        expected: "a boolean",
        shown: show(runtime.bun),
      })
  }
  const fonts = options.fonts
  if (fonts !== undefined) {
    if (!Array.isArray(fonts))
      throw new DiagnosticError(HAMUR_E6101, {
        subject: "ogImage.fonts",
        expected: 'an array of "<family>:<weight>"',
        shown: show(fonts),
      })
    fonts.forEach((font, index) => {
      if (typeof font !== "string" || !/^[^:]+:\d{3}$/.test(font))
        throw new DiagnosticError(HAMUR_E6124, {
          subject: `ogImage.fonts[${index}]`,
          value: show(font),
          expected: '"<family>:<weight>" such as "Inter:400"',
        })
    })
  }
  if (options.emoji !== undefined && options.emoji !== "noto" && options.emoji !== false)
    throw new DiagnosticError(HAMUR_E6101, {
      subject: "ogImage.emoji",
      expected: '"noto" or false',
      shown: show(options.emoji),
    })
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
  if (isStaticPreset(preset)) return [diagnostic(HAMUR_W6110, {})]
  const warnings: string[] = []
  if (runtime.cloudflare !== undefined && !CLOUDFLARE_PRESETS.includes(preset))
    warnings.push(diagnostic(HAMUR_W6126, { preset: JSON.stringify(preset) }))
  if (runtime.bun === true && !BUN_PRESETS.includes(preset))
    warnings.push(diagnostic(HAMUR_W6127, { preset: JSON.stringify(preset) }))
  if (!runtimeRasteriser(runtime, preset)) warnings.push(diagnostic(HAMUR_W6128, { preset: JSON.stringify(preset) }))
  return warnings
}
