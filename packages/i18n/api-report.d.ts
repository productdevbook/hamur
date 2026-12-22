// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/i18n
declare module "@hamur/i18n" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  export interface HamurI18nLocales {}
  export interface HamurI18nMessages {}
  export interface HamurI18nTags {}
  export type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  export type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  export type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  export type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  export interface I18nOptions {
    locales: (string | LocaleInput)[]
    defaultLocale: string
    strategy?: "prefix_except_default" | "prefix" | "prefix_and_default" | "no_prefix"
    redirectToDefaultLocale?: boolean
    detect?: {
      cookie?: string | false
      redirect?: "root" | "all" | false
    }
    pages?: Record<string, Partial<Record<string, string | false>>>
    missingPage?: "404" | "redirect" | "rewrite"
    timeZone?: string
    fallback?: "default" | false | Record<string, string[]>
    localizeLinks?: boolean
    split?: false | "route"
    dropUnusedKeys?: boolean
    keepKeys?: string[]
    syntax?: "mf1" | "mf2"
    catalog?: string
  }
  export type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  export interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  export interface I18nRuntime {
    readonly locales: readonly LocaleInfo[]
    readonly defaultLocale: LocaleInfo
    readonly timeZone: string
    readonly locale: LocaleInfo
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
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
    preferredLocaleList(): LocaleInfo[]
  }
  export type I18nSetup = (options: ResolvedI18nOptions, hamur: HamurContext) => void | Promise<void>
  export interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  export interface LocaleInput {
    code: string
    language?: string
    dir?: "ltr" | "rtl"
    name?: string
    domain?: string
  }
  export interface ResolvedI18nOptions {
    locales: LocaleInfo[]
    defaultLocale: string
    strategy: "prefix_except_default" | "prefix" | "prefix_and_default" | "no_prefix"
    redirectToDefaultLocale: boolean
    detect: {
      cookie: string | false
      redirect: "root" | "all" | false
    }
    pages: Record<string, Partial<Record<string, string | false>>>
    missingPage: "404" | "redirect" | "rewrite"
    timeZone: string
    fallback: "default" | false | Record<string, string[]>
    localizeLinks: boolean
    split: false | "route"
    dropUnusedKeys: boolean
    keepKeys: string[]
    syntax: "mf1" | "mf2"
    catalog?: string
    domains?: Record<string, string>
  }
  export type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  export type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  export interface RichNode {
    tag: string
    children: RichParts
  }
  export type RichParts = readonly (string | RichNode)[]
  export interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  const _default: import("hamur/kit").HamurModule<I18nOptions, I18nOptions>
  export { _default as default }
}
declare module "hamur/app" {
  interface HamurLinkProps {
    locale?: import("@hamur/i18n").HamurLocale | false
  }
}

// @hamur/i18n/server
declare module "@hamur/i18n/server" {
  export interface CatalogDefinition {
    load(code: HamurLocale, event: HamurEvent): Promise<Record<string, string>> | Record<string, string>
    ttl?: number
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface ServerTranslation {
    locale: LocaleInfo
    t: Translator["t"] & {
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
  }
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function defineCatalog(definition: CatalogDefinition): CatalogDefinition
  export const i18nRedirect: (event: HamurEvent, mode?: "root" | "all") => Response | undefined
  export function localePath(event: HamurEvent, to: string | I18nRouteLocation, code: HamurLocale): Promise<string>
  export const preferredLocale: (event: HamurEvent) => LocaleInfo | undefined
  export const preferredLocaleList: (event: HamurEvent) => LocaleInfo[]
  export function useTranslation(event: HamurEvent): Promise<ServerTranslation>
}
declare module "hamur/server" {
  interface HamurEventContext {
    locale?: HamurLocale
  }
}

// @hamur/i18n/load
declare module "@hamur/i18n/load" {
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface ServerTranslation {
    locale: LocaleInfo
    t: Translator["t"] & {
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
  }
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useTranslation(ctx: LoadContext): Promise<ServerTranslation>
}

// @hamur/i18n/react
declare module "@hamur/i18n/react" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useI18n(): I18nFunctions<ReactNode>
  export function useLocale(): CurrentLocale
}

// @hamur/i18n/vue
declare module "@hamur/i18n/vue" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useI18n(): I18nFunctions<VNode[]> & {
    locale: ComputedRef<CurrentLocale>
  }
  export function useLocale(): ComputedRef<CurrentLocale>
}

// @hamur/i18n/preact
declare module "@hamur/i18n/preact" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useI18n(): I18nFunctions<ComponentChildren>
  export function useLocale(): CurrentLocale
}

// @hamur/i18n/svelte
declare module "@hamur/i18n/svelte" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  export type SvelteRich = readonly (
    | string
    | {
        readonly tag: string
        readonly children: SvelteRich
      }
  )[]
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useI18n(): I18nFunctions<SvelteRich> & {
    readonly locale: CurrentLocale
  }
  export function useLocale(): CurrentLocale
}

// @hamur/i18n/solid
declare module "@hamur/i18n/solid" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useI18n(): I18nFunctions<JSX.Element> & {
    locale: Accessor<CurrentLocale>
  }
  export function useLocale(): Accessor<CurrentLocale>
}

// @hamur/i18n/html
declare module "@hamur/i18n/html" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function useI18n(): I18nFunctions<string>
  export function useLocale(): CurrentLocale
}

// @hamur/i18n/angular
declare module "@hamur/i18n/angular" {
  export type CurrentLocale = LocaleInfo & {
    locales: readonly LocaleInfo[]
  }
  interface HamurI18nLocales {}
  interface HamurI18nMessages {}
  interface HamurI18nTags {}
  type HamurLocale = keyof HamurI18nLocales extends never ? string : keyof HamurI18nLocales & string
  type I18nArgsObject<K> = keyof HamurI18nMessages extends never
    ? Record<string, unknown>
    : K extends keyof HamurI18nMessages
      ? HamurI18nMessages[K]
      : never
  type I18nArgsTuple<K> = keyof HamurI18nMessages extends never
    ? [args?: Record<string, unknown>]
    : K extends keyof HamurI18nMessages
      ? keyof HamurI18nMessages[K] extends never
        ? []
        : [args: HamurI18nMessages[K]]
      : never
  interface I18nFunctions<N> {
    t: Translator["t"] & {
      rich: I18nRich<N>
      dynamic: Translator["dynamic"]
    }
    n: Translator["n"]
    d: Translator["d"]
    localePath(to: string | I18nRouteLocation): string
    switchLocalePath(code: HamurLocale): string
    absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
    allLocalePaths(to: string | I18nRouteLocation): {
      code: string
      language: string
      url: string
    }[]
    routeBaseName(name: string): string
  }
  type I18nKey = keyof HamurI18nMessages extends never ? string : keyof HamurI18nMessages & string
  type I18nRich<N> = <K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>) => N
  interface I18nRouteLocation {
    name: string
    params?: Record<string, string | string[]>
    query?: Record<string, string | string[]>
    hash?: string
  }
  interface LocaleInfo {
    code: HamurLocale
    language: string
    dir: "ltr" | "rtl"
    name: string
  }
  type RichHandlers<K, N> = keyof HamurI18nMessages extends never
    ? Record<string, (chunks: N) => N>
    : K extends keyof HamurI18nTags
      ? {
          [T in HamurI18nTags[K] & string]?: (chunks: N) => N
        }
      : Record<string, never>
  type RichJoin<N> = (
    parts: readonly (
      | string
      | {
          node: N
        }
    )[],
  ) => N
  export class TPipe implements PipeTransform {
    private readonly translate
    transform<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
  }
  interface Translator {
    readonly locale: LocaleInfo
    t<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string
    rich<N, K extends I18nKey>(key: K, args: I18nArgsObject<K>, handlers: RichHandlers<K, N>, join: RichJoin<N>): N
    dynamic(key: string, args?: Record<string, unknown>): string
    n(value: number | bigint, options?: Intl.NumberFormatOptions): string
    d(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  }
  export function injectI18n(): I18nFunctions<string> & {
    locale: Signal<CurrentLocale>
  }
  export function injectLocale(): Signal<CurrentLocale>
}
