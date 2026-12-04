import type { LocaleInfo } from "../types.ts"

const RANGE = /^[A-Za-z]{1,8}(-[A-Za-z0-9]{1,8})*$/
const QUALITY = /^q=(0(\.\d{0,3})?|1(\.0{0,3})?)$/i
const MAX_ENTRIES = 32

function subtag(tag: string): string | undefined {
  try {
    return new Intl.Locale(tag).language
  } catch {
    return undefined
  }
}

/** The first locale a range picks: one whose `language` or `code` equals it, else the first whose language subtag does. */
export function pickLocale(ranges: readonly string[], locales: readonly LocaleInfo[]): LocaleInfo | undefined {
  for (const range of ranges) {
    const lower = range.toLowerCase()
    const exact = locales.find((locale) => locale.language.toLowerCase() === lower || locale.code === lower)
    if (exact) return exact
    const language = subtag(range)
    const near = language && locales.find((locale) => subtag(locale.language) === language)
    if (near) return near
  }
  return undefined
}

/** The ranges of an `Accept-Language` header in `q` order (ties keep header order), without `*`, `q=0` and malformed entries. */
export function acceptedRanges(header: string | null | undefined): string[] {
  if (!header) return []
  const entries: { range: string; q: number; index: number }[] = []
  header
    .split(",")
    .slice(0, MAX_ENTRIES)
    .forEach((entry, index) => {
      const [range = "", ...params] = entry.split(";").map((part) => part.trim())
      if (!RANGE.test(range)) return
      let q = 1
      for (const param of params) {
        if (!QUALITY.test(param)) return
        q = Number(param.slice(2))
      }
      if (q > 0) entries.push({ range, q, index })
    })
  return entries.sort((a, b) => b.q - a.q || a.index - b.index).map((entry) => entry.range)
}

/** Every configured locale an `Accept-Language` header matches, best first, each once. */
export function negotiateAll(header: string | null | undefined, locales: readonly LocaleInfo[]): LocaleInfo[] {
  const found: LocaleInfo[] = []
  for (const range of acceptedRanges(header)) {
    const locale = pickLocale([range], locales)
    if (locale && !found.includes(locale)) found.push(locale)
  }
  return found
}

/** The locale an `Accept-Language` header asks for, if any. */
export function negotiate(header: string | null | undefined, locales: readonly LocaleInfo[]): LocaleInfo | undefined {
  return negotiateAll(header, locales)[0]
}
