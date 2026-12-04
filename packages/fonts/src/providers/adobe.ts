import type { FontProvider } from "../types.ts"
import { normalizeFamily, parseFontFaces, requestText } from "./css.ts"

export const adobe: FontProvider = {
  name: "adobe",
  async resolveFont(family, options) {
    const id = options.options?.id
    if (typeof id !== "string" || id === "") return undefined
    const css = await requestText(options.fetch, `https://use.typekit.net/${encodeURIComponent(id)}.css`, {
      missing: [404],
    })
    if (!css) return undefined
    const fonts = parseFontFaces(css)
      .filter((parsed) => normalizeFamily(parsed.family) === normalizeFamily(family))
      .map(({ face }) => face)
    return fonts.length ? { fonts } : undefined
  },
}
