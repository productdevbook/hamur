export interface I18nLocales {
  locales: Array<{ code: string; language: string }>
  defaultLocale: string
}

export interface PageRoute {
  name: string
  path: string
}

export type Alternates = Record<string, Array<[string, string]>>

const SEPARATOR = "___"

export function readLocales(input: unknown): I18nLocales | undefined {
  if (typeof input !== "object" || input === null) return undefined
  const { locales, defaultLocale } = input as { locales?: unknown; defaultLocale?: unknown }
  if (!Array.isArray(locales) || typeof defaultLocale !== "string") return undefined
  const found = locales.flatMap((locale: unknown) => {
    const entry =
      typeof locale === "string" ? { code: locale } : (locale as { code?: unknown; language?: unknown } | null)
    if (typeof entry?.code !== "string") return []
    return [
      {
        code: entry.code,
        language:
          typeof (entry as { language?: unknown }).language === "string"
            ? (entry as { language: string }).language
            : entry.code,
      },
    ]
  })
  return found.length ? { locales: found, defaultLocale } : undefined
}

export function pageAlternates(
  pages: PageRoute[],
  i18n: I18nLocales,
  listed: ReadonlySet<string>,
  clean: (path: string) => string | undefined,
): Alternates {
  const byName = new Map<string, Map<string, string>>()
  for (const { name, path } of pages) {
    const index = name.indexOf(SEPARATOR)
    const base = index === -1 ? name : name.slice(0, index)
    const code = index === -1 ? i18n.defaultLocale : name.slice(index + SEPARATOR.length)
    const cleaned = clean(path)
    if (cleaned === undefined || /[:*]/.test(path)) continue
    const copies = byName.get(base) ?? new Map<string, string>()
    copies.set(code, cleaned)
    byName.set(base, copies)
  }
  const result: Alternates = {}
  for (const copies of byName.values()) {
    const pairs: Array<[string, string]> = []
    for (const { code, language } of i18n.locales) {
      const path = copies.get(code)
      if (path !== undefined && listed.has(path)) pairs.push([language, path])
    }
    const fallback = copies.get(i18n.defaultLocale)
    if (fallback !== undefined && listed.has(fallback)) pairs.push(["x-default", fallback])
    if (pairs.length === 0) continue
    for (const path of copies.values()) if (listed.has(path)) result[path] = pairs
  }
  return result
}
