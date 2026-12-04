export type Fallback = "default" | false | Record<string, string[]>

/** The locales a missing key of `code` is looked up in, in order; the default locale ends every chain but its own. */
export function fallbackChain(fallback: Fallback | undefined, defaultLocale: string, code: string): string[] {
  if (code === defaultLocale || fallback === false) return []
  if (fallback === undefined || fallback === "default") return [defaultLocale]
  const own = (fallback[code] ?? []).filter((entry) => entry !== code && entry !== defaultLocale)
  return [...new Set(own), defaultLocale]
}
