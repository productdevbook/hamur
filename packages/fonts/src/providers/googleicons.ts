import type { FontProvider } from "../types.ts"
import { glyphsParam, normalizeFamily, parseFontFaces, requestText, withoutSubset } from "./css.ts"

const FAMILIES = ["Material Symbols Outlined", "Material Symbols Rounded", "Material Symbols Sharp", "Material Icons"]

export const googleicons: FontProvider = {
  name: "googleicons",
  async resolveFont(family, options) {
    const known = FAMILIES.find((name) => normalizeFamily(name) === normalizeFamily(family))
    if (!known) return undefined
    const css = await requestText(
      options.fetch,
      `https://fonts.googleapis.com/css2?family=${known.replace(/ /g, "+")}&display=swap${glyphsParam(options.glyphs)}`,
      { missing: [400, 404] },
    )
    if (!css) return undefined
    const fonts = parseFontFaces(css).map(({ face }) => withoutSubset(face))
    return fonts.length ? { fonts } : undefined
  },
}
