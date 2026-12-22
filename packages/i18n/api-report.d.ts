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

// @hamur/i18n/cli
declare module "@hamur/i18n/cli" {
  export interface I18nCommand {
    command: "extract"
    check?: boolean
    prune?: boolean
    out(line: string): void
  }
  export function runI18nCommand(args: I18nCommand, hamur: HamurContext): Promise<number>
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

// @hamur/i18n/diagnostics
declare module "@hamur/i18n/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5801: {
      readonly title: "hamur i18n runs in an app without @hamur/i18n"
      readonly message: "hamur i18n needs @hamur/i18n: bun add @hamur/i18n, then add i18n() to use"
      readonly cause: "`hamur i18n` is run and `i18n()` is not in `use`."
      readonly fix: "Install `@hamur/i18n` and add `i18n()` to `use`."
    }
    readonly HAMUR_E5802: {
      readonly title: "A locale domain is set with a static preset"
      readonly message: "i18n: locales[].domain needs a server preset (static serves one host)"
      readonly cause: "A locale has a `domain` and the preset is `static`, which serves one host."
      readonly fix: "Use a server preset, or remove the domains."
    }
    readonly HAMUR_E5803: {
      readonly title: "A locale domain is set with app.origin"
      readonly message: "i18n: locales[].domain cannot be used with app.origin, which gives every request one host"
      readonly cause: "A locale has a `domain` and `app.origin` is set. `app.origin` gives every request one host."
      readonly fix: "Remove one of them."
    }
    readonly HAMUR_E5804: {
      readonly title: "A locale domain is set with an isr route rule"
      readonly message: "i18n: locales[].domain cannot be used with an isr route rule on the {preset} preset ({pattern}); its ISR cache keys on the path, not the host"
      readonly cause: "A locale has a `domain` and an `isr` route rule is set on a preset whose ISR cache keys on the path, not the host."
      readonly fix: "Remove the `isr` rule, or the domains."
    }
    readonly HAMUR_E5805: {
      readonly title: "i18n.catalog is set with a static preset"
      readonly message: "i18n.catalog needs a server preset (static has no server to load the catalog)"
      readonly cause: "`i18n.catalog` is set and the preset is `static`, which has no server to load it."
      readonly fix: "Use a server preset, or remove `i18n.catalog`."
    }
    readonly HAMUR_E5806: {
      readonly title: "An i18n option has an invalid value"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5807: {
      readonly title: "A locale message has a syntax error"
      readonly message: "Syntax error in the message: {cause}"
      readonly cause: "A locale message has a syntax error. The message is the parser's."
      readonly fix: "Fix the message."
    }
    readonly HAMUR_E5808: {
      readonly title: "A message argument is used as two types"
      readonly message: "argument {name} is used as both {known} and {kind}"
      readonly cause: "A message uses an argument as two types, for example as a number and as a date."
      readonly fix: "Use one type for the argument."
    }
    readonly HAMUR_E5809: {
      readonly title: "A locale file key is empty"
      readonly message: 'key {key} must not be empty or contain "."'
      readonly cause: "A key of a locale file is empty."
      readonly fix: "Give the key a name."
    }
    readonly HAMUR_E5810: {
      readonly title: "A locale file value is neither a string nor an object"
      readonly message: "{key} must be a string or an object"
      readonly cause: "A value of a locale file is neither a string nor an object."
      readonly fix: "Make it a message string or a group of messages."
    }
    readonly HAMUR_E5811: {
      readonly title: "A locale file is not a JSON object"
      readonly message: "must be a JSON object"
      readonly cause: "A locale file holds the messages of one locale as keys and values, and its top level is an array, a string or another value."
      readonly fix: "Make the file an object."
    }
    readonly HAMUR_E5812: {
      readonly title: "A locale file is not valid JSON"
      readonly message: "invalid JSON ({as})"
      readonly cause: "`@hamur/i18n` parses each locale file as JSON at build, and the file has a syntax error."
      readonly fix: "Fix the file."
    }
    readonly HAMUR_E5813: {
      readonly title: "A locale file defines a key twice"
      readonly message: "{twice} is defined twice"
      readonly cause: "A locale file defines one key twice."
      readonly fix: "Keep one."
    }
    readonly HAMUR_E5814: {
      readonly title: "The i18n.catalog file does not exist"
      readonly message: "i18n.catalog {catalog} does not exist"
      readonly cause: "The file named by `i18n.catalog` does not exist."
      readonly fix: "Fix the path, or create the file."
    }
    readonly HAMUR_E5815: {
      readonly title: "The i18n.catalog file does not export defineCatalog"
      readonly message: "{relative} must export default defineCatalog({{ … }})"
      readonly cause: "The `i18n.catalog` file has no `export default defineCatalog({ … })`."
      readonly fix: "Export the catalog as default."
    }
    readonly HAMUR_E5816: {
      readonly title: "A route name contains the route-copy separator"
      readonly message: 'i18n: route name "{record}" ({shown}) contains "___", which route copies use'
      readonly cause: "A route name has `___`, which the localized copies of routes use."
      readonly fix: "Rename the route."
    }
    readonly HAMUR_E5817: {
      readonly title: "i18n.pages names a route that does not exist"
      readonly message: 'i18n.pages: no route named "{name}"'
      readonly cause: "Each key of `i18n.pages` is the name of a page route, and no route of the app has that name."
      readonly fix: "Fix the route name."
    }
    readonly HAMUR_E5818: {
      readonly title: "i18n.pages names a locale that is not in i18n.locales"
      readonly message: 'i18n.pages.{name}: "{code}" is not in i18n.locales'
      readonly cause: "`i18n.pages.<route>` has a locale code that is not in `i18n.locales`."
      readonly fix: "Fix the code, or add the locale."
    }
    readonly HAMUR_E5819: {
      readonly title: "An i18n.pages path is not a route path"
      readonly message: 'i18n.pages.{name}.{code} {path} must be a route path starting with "/"'
      readonly cause: "An `i18n.pages` path does not start with `/`."
      readonly fix: "Write a route path with a leading `/`."
    }
    readonly HAMUR_E5820: {
      readonly title: "An i18n.pages path does not keep the params of its route"
      readonly message: 'i18n.pages.{name}.{code} {path} must keep the params of "{record}" ({names})'
      readonly cause: "A localized path answers for the same page, so it must have the same dynamic params as the route's path."
      readonly fix: "Keep every param of the route in the path."
    }
    readonly HAMUR_E5821: {
      readonly title: "Two localized route copies have one path"
      readonly message: 'i18n: route copy "{path}" ({name}) clashes with "{otherPath}" ({otherName}, {shown})'
      readonly cause: "Two localized copies of routes have the same path."
      readonly fix: "Give one another path."
    }
    readonly HAMUR_E5822: {
      readonly title: "A message key has an empty segment"
      readonly message: "key {key} must not have an empty segment"
      readonly cause: "A message key has an empty segment, for example `a..b`."
      readonly fix: "Fix the key."
    }
    readonly HAMUR_E5823: {
      readonly title: "A message key is added under a message"
      readonly message: "{parts} is a message, so {key} cannot be added"
      readonly cause: "`hamur i18n extract` would add a key below a key that is a message."
      readonly fix: "Rename one of the keys."
    }
    readonly HAMUR_E5824: {
      readonly title: "A message key is added over a group of messages"
      readonly message: "{key} is a group of messages, not a message"
      readonly cause: "`hamur i18n extract` would add a message at a key that is a group of messages."
      readonly fix: "Rename one of the keys."
    }
    readonly HAMUR_E5825: {
      readonly title: "hamur i18n extract gets --check and --prune together"
      readonly message: "--check and --prune cannot be used together"
      readonly cause: "`hamur i18n extract` is run with `--check` and `--prune` both."
      readonly fix: "Use one of them."
    }
    readonly HAMUR_E5826: {
      readonly title: "hamur i18n extract --prune finds dynamic keys"
      readonly message: "--prune needs every key to be static; fix the dynamic keys above"
      readonly cause: "`hamur i18n extract --prune` found a key that is not a string literal, so it cannot tell which keys are used."
      readonly fix: "Make the keys static, as the lines above the message show."
    }
    readonly HAMUR_E5827: {
      readonly title: "A locale message has a tag the default locale's message lacks"
      readonly message: "{where} {key}: tag <{tag}> is not in the default locale's message"
      readonly cause: "A message of a locale has a tag that the message of the default locale does not have."
      readonly fix: "Make the messages use the same tags."
    }
    readonly HAMUR_E5828: {
      readonly title: "A locale message has an argument the default locale's message lacks"
      readonly message: "{where} {key}: argument {name} is not in the default locale's message"
      readonly cause: "A message of a locale has an argument that the message of the default locale does not have."
      readonly fix: "Make the messages use the same arguments."
    }
    readonly HAMUR_E5829: {
      readonly title: "A locale message argument has another type than the default locale's"
      readonly message: "{where} {key}: argument {name} is {kind}, the default locale's message has {expected}"
      readonly cause: "An argument of a message has another type than in the default locale's message."
      readonly fix: "Use the same type."
    }
    readonly HAMUR_W5830: {
      readonly title: "A locale file's keys differ from the default locale's"
      readonly message: "i18n: {text}"
      readonly cause: "A locale file has keys that the default locale's file lacks, or lacks keys it has. The message names them."
      readonly fix: "Add or remove the keys so the files match."
    }
    readonly HAMUR_W5831: {
      readonly title: "The i18n build finds a locale file or message key it cannot use fully"
      readonly message: "i18n: {text}"
      readonly cause: "The i18n build found a locale file or key it cannot use fully. The message names it."
      readonly fix: "Fix the file or key."
    }
    readonly HAMUR_W5832: {
      readonly title: 'The root path is prerendered, so detect.redirect "root" never runs'
      readonly message: 'i18n: "/" is prerendered, so detect.redirect "root" never runs for it'
      readonly cause: '`/` is prerendered, so `detect.redirect: "root"` never runs for it.'
      readonly fix: "Do not prerender `/`, or remove the option."
    }
    readonly HAMUR_W5833: {
      readonly title: "site.url is not set, so i18n writes no hreflang or canonical links"
      readonly message: "site.url is not set; hreflang and canonical links are not written"
      readonly cause: "`site.url` is not set, so no `hreflang` or canonical links are written."
      readonly fix: "Set `site.url`."
    }
    readonly HAMUR_W5834: {
      readonly title: "no_prefix prerenders only the default locale"
      readonly message: "i18n: no_prefix prerenders only the default locale ({defaultLocale}); other locales render at request time"
      readonly cause: "The strategy is `no_prefix` and prerender is on, so only the default locale is prerendered."
      readonly fix: "Use a prefix strategy if you want every locale prerendered."
    }
    readonly HAMUR_E5835: {
      readonly title: "A locale file key contains a dot"
      readonly message: 'key {key} contains "."; "." nests keys ({{ "a": {{ "b": … }} }} is "a.b"), so use a key without it and put the text in the value: "Type to search": "Type to search..."'
      readonly cause: "A key of a locale file has a `.` in it. A dot separates the levels of the keys, so a sentence that ends in `...` cannot be a key."
      readonly fix: 'Use a short key without a dot and put the text in the value: `"Type to search": "Type to search..."`.'
    }
    readonly HAMUR_E5836: {
      readonly title: "useI18n runs without @hamur/i18n"
      readonly message: 'useI18n() needs the "@hamur/i18n" module: app.i18n is missing'
      readonly cause: "`useI18n` is called in an app that has no `app.i18n`: `i18n()` is not in `use`."
      readonly fix: "Add `i18n()` to `use`."
    }
    readonly HAMUR_E5837: {
      readonly title: "useTranslation runs before the i18n app plugin"
      readonly message: 'useTranslation(ctx) needs the "@hamur/i18n" module: its app plugin has not run'
      readonly cause: "`useTranslation(ctx)` is called where the app plugin of `@hamur/i18n` has not run: `i18n()` is not in `use`, or the call is outside a request."
      readonly fix: "Add `i18n()` to `use`, and call it in a loader or a handler."
    }
    readonly HAMUR_E5838: {
      readonly title: "The file of i18n.catalog has no defineCatalog default export"
      readonly message: "the file of i18n.catalog must export default defineCatalog({{ … }})"
      readonly cause: "The file `i18n.catalog` names does not default-export a `defineCatalog` definition with a `load` function."
      readonly fix: "Export `defineCatalog({ load })` as the default."
    }
    readonly HAMUR_E5839: {
      readonly title: "defineCatalog has no load function"
      readonly message: "defineCatalog needs load(code, event)"
      readonly cause: "`defineCatalog` got a definition without a `load` function."
      readonly fix: "Write `load(code, event)`."
    }
    readonly HAMUR_E5840: {
      readonly title: "defineCatalog ttl is not a positive number"
      readonly message: "defineCatalog: ttl must be a positive number of seconds (got {shown})"
      readonly cause: "The `ttl` of a catalog definition is not a finite number above 0."
      readonly fix: "Use a positive number of seconds."
    }
    readonly HAMUR_E5841: {
      readonly title: "A catalog load returned something that is not an object"
      readonly message: "load must return an object of message strings (got {kind})"
      readonly cause: "The `load` of `defineCatalog` returned a value that is not an object of messages."
      readonly fix: "Return an object of message strings."
    }
    readonly HAMUR_E5842: {
      readonly title: "A locale code is not in i18n.locales"
      readonly message: 'i18n: "{code}" is not in i18n.locales'
      readonly cause: "A locale code passed to the i18n runtime is not one of `i18n.locales`."
      readonly fix: "Use a code of `i18n.locales`."
    }
    readonly HAMUR_E5843: {
      readonly title: "The value is not an i18n runtime"
      readonly message: "i18n: not an I18nRuntime of @hamur/i18n"
      readonly cause: "A function of `@hamur/i18n` got an object that the module did not create."
      readonly fix: "Pass `useApp().i18n`."
    }
    readonly HAMUR_E5844: {
      readonly title: "An i18n function needs the app's i18n"
      readonly message: "i18n: {name} needs the app's i18n (useApp().i18n)"
      readonly cause: "The i18n runtime used was made without the app plugin, so it cannot do what the function needs."
      readonly fix: "Use the runtime of the app, `useApp().i18n`."
    }
    readonly HAMUR_E5845: {
      readonly title: "A route name is not a localized route"
      readonly message: 'i18n: no route named "{name}"'
      readonly cause: "A localized path was asked for a route name that has no entry in the route table."
      readonly fix: "Use the name of a route of the app."
    }
    readonly HAMUR_E5846: {
      readonly title: "An absolute locale path has no origin"
      readonly message: "i18n: {name} needs site.url or locales[].domain"
      readonly cause: "An absolute URL of a locale needs an origin, and neither `site.url` nor the `domain` of the locale is set."
      readonly fix: "Set `site.url` or `domain` in `i18n.locales`."
    }
    readonly HAMUR_E5847: {
      readonly title: "setLocale has no navigator"
      readonly message: "i18n: setLocale needs the app plugin's navigator"
      readonly cause: "`setLocale` switches a prefixed locale by navigating, and the app plugin gave the runtime no navigator."
      readonly fix: "Call `setLocale` on the runtime of the running app."
    }
    readonly HAMUR_E5848: {
      readonly title: "A route has no path in a locale"
      readonly message: 'i18n: route "{name}" has no path in "{code}"'
      readonly cause: "A path was built for a route and a locale where the route has no path."
      readonly fix: "Give the route a path in that locale, or ask for another locale."
    }
    readonly HAMUR_E5849: {
      readonly title: "A localized route path is missing a param"
      readonly message: 'i18n: route "{name}" needs the param "{param}"'
      readonly cause: "A path was built for a route without a value for one of its params."
      readonly fix: "Pass the param."
    }
    readonly HAMUR_E5850: {
      readonly title: "A locale's messages are not loaded"
      readonly message: 'i18n: locale "{code}" is not loaded'
      readonly cause: "A translator was asked for a locale whose messages are not in the store."
      readonly fix: "Load the locale first, or switch to a loaded one."
    }
    readonly HAMUR_E5851: {
      readonly title: "An i18n option has an invalid value (wrong value)"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5852: {
      readonly title: "An i18n option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5853: {
      readonly title: "An i18n option has an invalid value (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5854: {
      readonly title: "An i18n option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5855: {
      readonly title: "An i18n option has an invalid value (i18n.locales: … and … share the domain …)"
      readonly message: "i18n.locales: {other} and {code} share the domain {domainsOther}"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5856: {
      readonly title: "An i18n option has an invalid value (i18n.locales[…] has no domain; set domain on every locale or none)"
      readonly message: "i18n.locales[{missing}] has no domain; set domain on every locale or none"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5857: {
      readonly title: "An i18n option has an invalid value (i18n.strategy cannot be set with locales[].domain; each domain serves one locale without a prefix)"
      readonly message: "i18n.strategy cannot be set with locales[].domain; each domain serves one locale without a prefix"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5858: {
      readonly title: "An i18n option has an invalid value (i18n.locales must list at least one locale)"
      readonly message: "i18n.locales must list at least one locale"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5859: {
      readonly title: "An i18n option has an invalid value (i18n.locales: … is listed twice)"
      readonly message: "i18n.locales: {code} is listed twice"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5860: {
      readonly title: "An i18n option has an invalid value (i18n.fallback[…] lists … itself)"
      readonly message: "i18n.fallback[{key}] lists {key2} itself"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5861: {
      readonly title: "An i18n option has an invalid value (i18n.pages.….…: the default locale always has its page)"
      readonly message: "i18n.pages.{name}.{defaultLocale}: the default locale always has its page"
      readonly cause: "An `i18n` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5862: {
      readonly title: "i18n.baseUrl was removed"
      readonly message: "i18n.baseUrl was removed: set site.url (HAMUR_SITE_URL at run time)"
      readonly cause: "The `i18n.baseUrl` option no longer exists; the site URL comes from `site.url`."
      readonly fix: "Remove `i18n.baseUrl` and set `site.url`, or `HAMUR_SITE_URL` at run time."
    }
  }
}
