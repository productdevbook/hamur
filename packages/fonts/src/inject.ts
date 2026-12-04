import { fallbackFamily, type FallbackOverrides } from "./build/fallbacks.ts"
import type { FontFaceData, FontFormat } from "./types.ts"

export interface FaceDescriptors {
  display: string
  unicodeRange?: string
  stretch?: string
  featureSettings?: string
  variationSettings?: string
}

const CSS_FORMAT: Record<FontFormat, string> = { woff2: "woff2", woff: "woff", ttf: "truetype", otf: "opentype" }

export const quote = (text: string): string => `"${text.replace(/[\\"]/g, "\\$&").replace(/\n/g, "\\a ")}"`
const cssUrl = (url: string): string => (/^[\w\-./%~]+$/.test(url) ? `url(${url})` : `url(${quote(url)})`)

/** One `@font-face` rule. A descriptor the family sets (`descriptors`) wins over the provider's. */
export function fontFaceRule(family: string, face: FontFaceData, descriptors: FaceDescriptors): string {
  const src = face.src.map((entry) =>
    "name" in entry
      ? `local(${quote(entry.name)})`
      : `${cssUrl(entry.url)}${entry.format ? ` format(${quote(CSS_FORMAT[entry.format])})` : ""}`,
  )
  const parts = [`font-family: ${quote(family)}`, `src: ${src.join(", ")}`]
  const add = (name: string, value: string | undefined) => {
    if (value !== undefined && value !== "") parts.push(`${name}: ${value}`)
  }
  add("font-weight", face.weight)
  add("font-style", face.style === "normal" ? undefined : face.style)
  add("font-stretch", descriptors.stretch ?? face.stretch)
  add("unicode-range", descriptors.unicodeRange ?? face.unicodeRange)
  add("font-display", descriptors.display)
  add("font-feature-settings", descriptors.featureSettings ?? face.featureSettings)
  add("font-variation-settings", descriptors.variationSettings ?? face.variationSettings)
  return `@font-face { ${parts.join("; ")} }`
}

const percent = (ratio: number): string => `${Number((ratio * 100).toFixed(4))}%`

/** The face `"<Family> Fallback: <System>"`, the installed system font scaled to the web font's metrics. */
export function fallbackFaceRule(family: string, system: string, overrides: FallbackOverrides): string {
  return `@font-face { font-family: ${quote(fallbackFamily(family, system))}; src: local(${quote(system)}); size-adjust: ${percent(overrides.sizeAdjust)}; ascent-override: ${percent(overrides.ascent)}; descent-override: ${percent(overrides.descent)}; line-gap-override: ${percent(overrides.lineGap)} }`
}

/** Puts each `text` into `css` at its `at`, an offset of the original text. */
export function insertEdits(css: string, edits: Array<{ at: number; text: string }>): string {
  let out = css
  for (const edit of [...edits].sort((a, b) => b.at - a.at))
    out = `${out.slice(0, edit.at)}${edit.text}${out.slice(edit.at)}`
  return out
}

/** Puts `rules` into `css` at `at`, each on its own line. */
export function insertRules(css: string, at: number, rules: string[]): string {
  if (rules.length === 0) return css
  const head = css.slice(0, at)
  const tail = css.slice(at).replace(/^\r?\n/, "")
  return `${head}${head === "" || head.endsWith("\n") ? "" : "\n"}${rules.join("\n")}\n${tail}`
}
