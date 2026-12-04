import { queryCollection } from "@hamur/content/query"
import type { CollectionName, PageEntry } from "@hamur/content"

export const DEFAULT_LOCALE = "en"

const collections = { docs: { en: "docsEn", fr: "docsFr" } } as const satisfies Record<
  string,
  Record<string, CollectionName>
>

const prefixOf = (locale: string): string => (locale === DEFAULT_LOCALE ? "" : `/${locale}`)

/** The route path without the locale's URL prefix: `/fr/guide` is `/guide`. */
function bare(routePath: string, locale: string): string {
  const prefix = prefixOf(locale)
  if (!prefix || (routePath !== prefix && !routePath.startsWith(`${prefix}/`))) return routePath
  return routePath.slice(prefix.length) || "/"
}

export interface LocalizedPage {
  entry: PageEntry
  /** The locale of the collection the entry came from; not `locale` when the page fell back. */
  locale: string
}

/** `page(routePath)` reads `locale`'s collection of `base`, then the default locale's when the locale has no entry at that path. */
export function localizedCollection(base: keyof typeof collections, locale: string) {
  const names: Record<string, CollectionName> = collections[base]
  return {
    async page(routePath: string): Promise<LocalizedPage | undefined> {
      const path = bare(routePath, locale)
      for (const code of locale === DEFAULT_LOCALE ? [DEFAULT_LOCALE] : [locale, DEFAULT_LOCALE]) {
        const name = names[code]
        if (!name) continue
        const prefix = prefixOf(code)
        const entry = await queryCollection<PageEntry>(name)
          .path(path === "/" ? prefix || "/" : `${prefix}${path}`)
          .first()
        if (entry) return { entry, locale: code }
      }
      return undefined
    },
  }
}
