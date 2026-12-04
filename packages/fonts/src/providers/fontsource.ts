import type { FontFaceData, FontFormat, FontProvider } from "../types.ts"
import { requestText, weightRange } from "./css.ts"

type Variants = Record<string, Record<string, Record<string, { url?: Partial<Record<FontFormat, string>> }>>>
interface FontsourceFont {
  variants?: Variants
  unicodeRange?: Record<string, string>
}

export const fontsourceId = (family: string): string => family.toLowerCase().trim().replace(/\s+/g, "-")

/** The faces of `api.fontsource.org/v1/fonts/<id>`; a weight range takes every static weight inside it. */
export function parseFontsource(
  answer: FontsourceFont,
  options: { weights: string[]; styles: string[]; subsets: string[]; formats: FontFormat[] },
): FontFaceData[] {
  const wanted = options.weights.map(weightRange)
  const out: FontFaceData[] = []
  for (const weight of Object.keys(answer.variants ?? {}).sort((a, b) => Number(a) - Number(b))) {
    if (!wanted.some(([low, high]) => Number(weight) >= low && Number(weight) <= high)) continue
    for (const style of options.styles) {
      for (const subset of options.subsets) {
        const urls = answer.variants![weight]![style]?.[subset]?.url
        if (!urls) continue
        const src = options.formats.filter((format) => urls[format]).map((format) => ({ url: urls[format]!, format }))
        if (!src.length) continue
        const unicodeRange = answer.unicodeRange?.[subset]
        out.push({ src, weight, style, subset, ...(unicodeRange ? { unicodeRange } : {}) })
      }
    }
  }
  return out
}

export const fontsource: FontProvider = {
  name: "fontsource",
  async resolveFont(family, options) {
    const text = await requestText(
      options.fetch,
      `https://api.fontsource.org/v1/fonts/${encodeURIComponent(fontsourceId(family))}`,
      { missing: [404], headers: { accept: "application/json" } },
    )
    if (!text) return undefined
    let answer: FontsourceFont
    try {
      answer = JSON.parse(text) as FontsourceFont
    } catch {
      throw new Error("api.fontsource.org answered something that is not JSON")
    }
    const fonts = parseFontsource(answer, options)
    return fonts.length ? { fonts } : undefined
  },
}
