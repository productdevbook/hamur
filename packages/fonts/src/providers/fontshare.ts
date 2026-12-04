import type { FontProvider, ResolveFontOptions } from "../types.ts"
import { isRange, keepRequested, parseFontFaces, requestText, weightRange } from "./css.ts"

/** `satoshi@400;400i;700`; a range is `300..900`. */
export function fontshareParam(family: string, options: Pick<ResolveFontOptions, "weights" | "styles">): string {
  const slug = family.toLowerCase().trim().replace(/\s+/g, "-")
  const tokens: string[] = []
  for (const weight of options.weights) {
    const base = isRange(weight) ? weight.replace(" ", "..") : weight
    if (options.styles.some((style) => style !== "italic")) tokens.push(base)
    if (options.styles.includes("italic")) tokens.push(`${base}i`)
  }
  return `${slug}@${tokens.join(";")}`
}

export const fontshare: FontProvider = {
  name: "fontshare",
  async resolveFont(family, options) {
    const css = await requestText(
      options.fetch,
      `https://api.fontshare.com/v2/css?f[]=${fontshareParam(family, options)}&display=swap`,
      { missing: [404] },
    )
    if (!css) return undefined
    const wanted = options.weights.map(weightRange)
    const fonts = keepRequested(
      parseFontFaces(css).map(({ face }) => face),
      options,
      { subsets: false },
    ).filter(({ weight }) => {
      if (!weight) return true
      const [low, high] = weightRange(weight)
      return wanted.some(([from, to]) => low >= from && high <= to)
    })
    return fonts.length ? { fonts } : undefined
  },
}
