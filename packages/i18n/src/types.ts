// The augmentation alone does not load "hamur" under TS 7.
import type {} from "hamur"
import type {} from "hamur/app"
import type { HamurContext } from "hamur/kit"

export interface LocaleInput {
  code: string
  language?: string
  dir?: "ltr" | "rtl"
  name?: string
  /** The `http:`/`https:` origin that serves this locale without a prefix; on every locale or none. */
  domain?: string
}

export interface I18nOptions {
  locales: (string | LocaleInput)[]
  defaultLocale: string
  strategy?: "prefix_except_default" | "prefix" | "prefix_and_default" | "no_prefix"
  redirectToDefaultLocale?: boolean
  detect?: { cookie?: string | false; redirect?: "root" | "all" | false }
  /** A path per locale; `false` makes no copy of the page in that locale. */
  pages?: Record<string, Partial<Record<string, string | false>>>
  /** The answer at the URL of a copy that is `false`; default `"404"`. */
  missingPage?: "404" | "redirect" | "rewrite"
  timeZone?: string
  /** `"default"`, `false`, or a chain of locale codes per code (the default locale ends every chain). */
  fallback?: "default" | false | Record<string, string[]>
  /** `Link` paths go through `localePath`; default `true`. */
  localizeLinks?: boolean
  /** `"route"` ships each page the messages it reads, in one chunk per locale and route; default `false`. */
  split?: false | "route"
  /** Keys no static `t()` call in the client build names are left out of every client chunk; default `false`. */
  dropUnusedKeys?: boolean
  /** Globs (`*` one segment, `**` any) of keys `dropUnusedKeys` keeps; default `[]`. */
  keepKeys?: string[]
  /** The message syntax of every catalog; default `"mf1"`. */
  syntax?: "mf1" | "mf2"
  /** A server file below the root whose default export is `defineCatalog({ load, ttl })`, a run-time catalog. */
  catalog?: string
}

export interface LocaleInfo {
  code: HamurLocale
  language: string
  dir: "ltr" | "rtl"
  name: string
}

/** `useLocale()` of an adapter entry: the locale of the current page and every configured locale. */
export type CurrentLocale = LocaleInfo & { locales: readonly LocaleInfo[] }

export interface ResolvedI18nOptions {
  locales: LocaleInfo[]
  defaultLocale: string
  strategy: "prefix_except_default" | "prefix" | "prefix_and_default" | "no_prefix"
  redirectToDefaultLocale: boolean
  detect: { cookie: string | false; redirect: "root" | "all" | false }
  pages: Record<string, Partial<Record<string, string | false>>>
  missingPage: "404" | "redirect" | "rewrite"
  timeZone: string
  fallback: "default" | false | Record<string, string[]>
  localizeLinks: boolean
  split: false | "route"
  dropUnusedKeys: boolean
  keepKeys: string[]
  syntax: "mf1" | "mf2"
  /** The path of the run-time catalog's file, as given. */
  catalog?: string
  /** Locale code → origin, when the locales set `domain`. */
  domains?: Record<string, string>
}

export type I18nSetup = (options: ResolvedI18nOptions, hamur: HamurContext) => void | Promise<void>

/** Message key → argument object, filled by typegen. */
export interface HamurI18nMessages {}
/** Locale code → `true`, filled by typegen. */
export interface HamurI18nLocales {}
/** Message key → the union of its tag names, filled by typegen for the keys that have tags. */
export interface HamurI18nTags {}

/** A tag of a rich message and the parts between its open and close. */
export interface RichNode {
  tag: string
  children: RichParts
}
export type RichParts = readonly (string | RichNode)[]

/**
 * The one function an adapter gives `Translator.rich`: it makes its node type from the parts of one level.
 * A string is message text (the adapter escapes it if its output needs it); `{ node }` is what a handler or a nested level returned.
 */
export type RichJoin<N> = (parts: readonly (string | { node: N })[]) => N

export type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
export type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
export type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
  ? [args?: Record<string, unknown>]
  : K extends keyof HamurI18nMessages
    ? keyof HamurI18nMessages[K] extends never
      ? []
      : [args: HamurI18nMessages[K]]
    : never

export type I18nArgsObject<K> = keyof HamurI18nMessages extends never
  ? Record<string, unknown>
  : K extends keyof HamurI18nMessages
    ? HamurI18nMessages[K]
    : never

/** `{ [tag]: (chunks) => node }` for the tags of key `K`; typegen limits the names, and a tag without a handler renders its chunks. */
export type RichHandlers<K, N> = keyof HamurI18nMessages extends never
  ? Record<string, (chunks: N) => N>
  : K extends keyof HamurI18nTags
    ? { [T in HamurI18nTags[K] & string]?: (chunks: N) => N }
    : Record<string, never>

/** `t.rich` of an adapter entry, with the adapter's node type `N` fixed. */
export type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N

export interface I18nRouteLocation {
  name: string
  params?: Record<string, string | string[]>
  query?: Record<string, string | string[]>
  hash?: string
}

export interface Translator {
  readonly locale: LocaleInfo
  t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
  /** `t` for a message with tags; `join` makes the adapter's node type of each level. */
  rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
  /** An untyped key: the run-time catalog, then the file catalog, then `fallback`. */
  dynamic(key: string, args?: Record<string, unknown>): string
  n(value: number | bigint, options?: Intl.NumberFormatOptions): string
  d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
}

export interface I18nRuntime {
  readonly locales: readonly LocaleInfo[]
  readonly defaultLocale: LocaleInfo
  /** `i18n.timeZone`, `"UTC"` when unset: the zone of `d()` and of the adapters' `Time`. */
  readonly timeZone: string
  /** The app's current locale: `localeOf(route.path)` under the prefix strategies, the request's or the chosen one under `no_prefix`. */
  readonly locale: LocaleInfo
  /** `navigateTo(switchLocalePath(code))` under the prefix strategies; under `no_prefix` the cookie, the locale chunk and the navigator's `refresh()`. */
  setLocale(code: HamurLocale): Promise<void>
  localeOf(path: string): LocaleInfo
  load(code: HamurLocale): Promise<void>
  translator(code: HamurLocale): Translator
  localePath(to: string | I18nRouteLocation, code: HamurLocale): string
  switchLocalePath(
    route: {
      path: string
      name?: string | null
      params: Record<string, string | string[]>
      query: Record<string, string | string[]>
      hash: string
    },
    code: HamurLocale,
  ): string
  /** `localePath(to, code)` on the locale's `domain`, else `site.url`, with `app.baseURL`; `code` is the current locale's by default. Throws with neither origin. */
  absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
  /** `absoluteLocalePath` of `to` in every locale that has a copy of it, for hreflang lists and sitemaps. */
  allLocalePaths(to: string | I18nRouteLocation): { code: string; language: string; url: string }[]
  routeBaseName(name: string): string
  /** The configured locales `Accept-Language` (`navigator.languages` in the browser) matches, best first. */
  preferredLocaleList(): LocaleInfo[]
}

declare module "hamur" {
  interface HamurModuleOptions {
    i18n?: I18nOptions
  }
}

declare module "hamur/app" {
  interface HamurLinkProps {
    // By the package's name: an installed app's program has this file and its declaration, which must declare one type.
    /** The locale of the link's path, the page's by default; `false` keeps `to` as written. */
    locale?: import("@hamur/i18n").HamurLocale | false
  }
}
