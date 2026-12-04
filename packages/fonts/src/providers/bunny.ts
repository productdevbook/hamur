import type { FontProvider, ResolveFontOptions } from "../types.ts"
import { keepRequested, parseFontFaces, requestText, weightRange } from "./css.ts"

/** `inter:400,400i,700`; a range asks every hundred inside it, because Bunny serves static weights. */
export function bunnyFamilyParam(family: string, options: Pick<ResolveFontOptions, "weights" | "styles">): string {
  const weights = new Set<number>()
  for (const weight of options.weights) {
    const [low, high] = weightRange(weight)
    if (low === high) weights.add(low)
    else for (let at = Math.ceil(low / 100) * 100; at <= high; at += 100) weights.add(at)
  }
  const tokens: string[] = []
  for (const weight of [...weights].sort((a, b) => a - b)) {
    if (options.styles.some((style) => style !== "italic")) tokens.push(String(weight))
    if (options.styles.includes("italic")) tokens.push(`${weight}i`)
  }
  return `${family.toLowerCase().trim().replace(/\s+/g, "-")}:${tokens.join(",")}`
}

export const bunny: FontProvider = {
  name: "bunny",
  async resolveFont(family, options) {
    const css = await requestText(
      options.fetch,
      `https://fonts.bunny.net/css?family=${bunnyFamilyParam(family, options)}`,
      { missing: [404] },
    )
    if (!css) return undefined
    const fonts = keepRequested(
      parseFontFaces(css).map(({ face }) => face),
      options,
    )
    return fonts.length ? { fonts } : undefined
  },
}
