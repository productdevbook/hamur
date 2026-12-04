import type { FontProvider, ResolveFontOptions } from "../types.ts"
import { glyphsParam, isRange, keepRequested, parseFontFaces, requestText } from "./css.ts"

const unique = (values: string[]): string[] => [...new Set(values)]

/** The `family=` value of the CSS2 API: axes and tuples sorted, as the API requires. */
export function googleFamilyParam(family: string, options: Pick<ResolveFontOptions, "weights" | "styles">): string {
  const name = encodeURIComponent(family).replace(/%20/g, "+")
  const weights = unique(options.weights.map((weight) => (isRange(weight) ? weight.replace(" ", "..") : weight))).sort(
    (a, b) => parseInt(a) - parseInt(b),
  )
  const italic = options.styles.includes("italic")
  const upright = options.styles.some((style) => style !== "italic")
  if (!italic) return `${name}:wght@${weights.join(";")}`
  const tuples = [...(upright ? weights.map((weight) => `0,${weight}`) : []), ...weights.map((weight) => `1,${weight}`)]
  return `${name}:ital,wght@${tuples.join(";")}`
}

export const google: FontProvider = {
  name: "google",
  async resolveFont(family, options) {
    const url = `https://fonts.googleapis.com/css2?family=${googleFamilyParam(family, options)}&display=swap${glyphsParam(options.glyphs)}`
    const css = await requestText(options.fetch, url, { missing: [400, 404] })
    if (!css) return undefined
    const fonts = keepRequested(
      parseFontFaces(css).map(({ face }) => face),
      options,
    )
    return fonts.length ? { fonts } : undefined
  },
}
