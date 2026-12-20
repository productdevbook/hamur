import type { HamurEvent } from "hamur/server"
import { below } from "./request.ts"
import { decodedPath, urlPath, withoutSlash } from "./paths.ts"
import { statement, type Bind, type Dialect } from "./publish.ts"

/** The locales of `@hamur/i18n`, of an app that has the module. */
export interface SiteLocales {
  /** `i18n.locales`, in their order. */
  list: ReadonlyArray<{ code: string; language?: string | undefined }>
  /** `i18n.defaultLocale`. */
  defaultLocale: string
  /** Whether a page is at no path without a locale: `i18n.strategy` is `"prefix"` and no locale has a domain. */
  isPrefixed?: boolean
  /** `localePath` of `@hamur/i18n/server`: the path of a page in a locale of `list`, a URL when the locale has a domain of its own. */
  localePath(event: HamurEvent, path: string, code: string): Promise<string>
}

/** What a write of an entry reads of them. */
export type WrittenLocales = Pick<SiteLocales, "list" | "defaultLocale">

/** The values of `cms_entries.locale` that stand for `locale`: an entry without one is in the default locale. */
export const spellingsOf = (locale: string, defaultLocale: string | undefined): string[] =>
  defaultLocale !== undefined && (locale === "" || locale === defaultLocale) ? [defaultLocale, ""] : [locale]

/** The locale an entry is in, the default one for an entry without any. */
export const localeOf = (locale: string | undefined, defaultLocale: string): string => locale || defaultLocale

const startsWithLocale = ({ list }: SiteLocales, path: string): boolean => {
  const first = path.split("/")[1]
  return list.some(({ code }) => code === first)
}

/**
 * The path visitors read the page of an entry at, its stored path in its locale: as stored without `@hamur/i18n`, and none for a locale
 * that is not listed, as the app has no page in it.
 */
export async function pageIn(
  event: HamurEvent,
  locales: SiteLocales | undefined,
  path: string,
  locale: string | undefined,
): Promise<string | undefined> {
  if (!locales) return path
  const own = localeOf(locale, locales.defaultLocale)
  if (!locales.list.some(({ code }) => code === own)) return undefined
  const page =
    locales.isPrefixed && !startsWithLocale(locales, path)
      ? `/${locales.defaultLocale}${path === "/" ? "" : path}`
      : path
  return locales.localePath(event, page, own)
}

/** Where visitors read a page: its path below `app.baseURL`, decoded, and the origin of a locale that has a domain of its own. */
export interface PagePlace {
  path: string
  origin: string
}

/** The pages of the entries in their locales, for one request. */
export interface Pages {
  /** Where the page of an entry is; nowhere in a locale the app does not have. */
  at(path: string, locale: string | undefined): Promise<PagePlace | undefined>
  /** The stored paths whose page may be at `path` in some locale, which `at` then tells. */
  storedFor(path: string): Promise<string[]>
}

export function pagesFor(event: HamurEvent, locales: SiteLocales | undefined, baseURL: string): Pages {
  const placeOf = (located: string): PagePlace => {
    if (located.startsWith("/")) return { path: withoutSlash(decodedPath(located)), origin: "" }
    const { pathname, origin } = new URL(located)
    return { path: withoutSlash(decodedPath(below(pathname, baseURL) ?? pathname)), origin }
  }
  return {
    async at(path, locale) {
      const url = urlPath(path)
      const located = await pageIn(event, locales, url, locale)
      if (located === undefined) return undefined
      return located === url ? { path, origin: "" } : placeOf(located)
    },
    async storedFor(path) {
      if (!locales) return [path]
      const plain = placeOf(await locales.localePath(event, urlPath(path), locales.defaultLocale)).path
      const unprefixed = [path, plain].flatMap((one) =>
        startsWithLocale(locales, one) ? [`/${one.split("/").slice(2).join("/")}`] : [],
      )
      return [...new Set([path, plain, ...unprefixed])]
    },
  }
}

/** A place in a group of translations: the entry the others name in `translation_of`, and the locale in each of its spellings. */
export interface TranslationPlace {
  tenant: string
  collection: string
  root: string
  locales: readonly string[]
}

const listed = (bind: Bind, values: readonly string[]) => values.map((value) => bind(value)).join(", ")

/** The condition that no entry out of the trash holds the place but `id`. The derived table lets MySQL read the table the statement writes. */
export const placeFree = (bind: Bind, { tenant, collection, root, locales }: TranslationPlace, id: string): string =>
  `(SELECT held FROM (SELECT COUNT(*) AS held FROM cms_entries g WHERE g.tenant_id = ${bind(tenant)} AND g.collection = ${bind(collection)} AND (g.id = ${bind(root)} OR g.translation_of = ${bind(root)}) AND g.id <> ${bind(id)} AND g.locale IN (${listed(bind, locales)}) AND g.trashed_at IS NULL AND g.hidden = 0) p) = 0`

/** The condition that no entry is a translation of `id`. */
export const hasNoTranslations = (bind: Bind, { tenant, collection }: TranslationPlace, id: string): string =>
  `(SELECT held FROM (SELECT COUNT(*) AS held FROM cms_entries c WHERE c.tenant_id = ${bind(tenant)} AND c.collection = ${bind(collection)} AND c.translation_of = ${bind(id)}) n) = 0`

/** The condition that an entry in `locale` keeps the site within the `limit` of locales of its plan: the locale has entries already, or there is room. */
export const localeFits = (
  bind: Bind,
  dialect: Dialect,
  { tenant, locale, defaultLocale, limit }: { tenant: string; locale: string; defaultLocale: string; limit: number },
): string => {
  const own = listed(bind, spellingsOf(locale, defaultLocale))
  const first = dialect === "postgres" ? `CAST(${bind(defaultLocale)} AS text)` : bind(defaultLocale)
  return `EXISTS (SELECT 1 FROM (SELECT MAX(CASE WHEN l.locale IN (${own}) THEN 1 ELSE 0 END) AS used, COUNT(DISTINCT CASE WHEN l.locale = '' THEN ${first} ELSE l.locale END) AS held FROM cms_entries l WHERE l.tenant_id = ${bind(tenant)} AND l.trashed_at IS NULL AND l.hidden = 0) p WHERE p.used = 1 OR p.held < ${limit})`
}

/** Whether a condition of a write holds now. */
export const holds = (condition: (bind: Bind, dialect: Dialect) => string) =>
  statement((bind, dialect) => `SELECT 1 AS ok WHERE ${condition(bind, dialect)}`)
