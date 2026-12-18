import { siteConfigOf, type AppContext } from "hamur/app"
import type {
  I18nRouteLocation,
  I18nRuntime,
  LocaleInfo,
  ResolvedI18nOptions,
  HamurLocale,
  Translator,
} from "../types.ts"
import type { FormattedTexts, FormatterTexts } from "./format.ts"
import type { Fallback } from "./chain.ts"
import { createMatcher, type Matcher, type RouteTable } from "./match.ts"
import { negotiateAll } from "./negotiate.ts"
import { loadMessages, loadRouteMessages, messageStore } from "./messages.ts"
import { createTranslators, type TextScope } from "./translate.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5843 } from "../diagnostics/HAMUR_E5843.ts"
import { HAMUR_E5842 } from "../diagnostics/HAMUR_E5842.ts"
import { HAMUR_E5844 } from "../diagnostics/HAMUR_E5844.ts"
import { HAMUR_E5845 } from "../diagnostics/HAMUR_E5845.ts"
import { HAMUR_E5846 } from "../diagnostics/HAMUR_E5846.ts"
import { HAMUR_E5847 } from "../diagnostics/HAMUR_E5847.ts"

/** What the runtime reads from `#hamur/i18n/options` and `#hamur/i18n/routes`. */
export interface I18nConfig extends RouteTable {
  locales: LocaleInfo[]
  defaultLocale: string
  strategy: ResolvedI18nOptions["strategy"]
  cookie: string | false
  /** `app.baseURL` with its trailing `/`, the fallback of `app.config.runtimeApp`. */
  baseURL?: string
  /** `Intl` time zone of `d()` and date arguments; `"UTC"` when absent. */
  timeZone?: string
  /** `"default"` when absent. */
  fallback?: Fallback
}

/** The prefix of the `cacheVariant` the server door sets under `no_prefix`, `locale:<code>`. */
export const LOCALE_VARIANT = "locale:"

const YEAR = 31536000

const configs = new WeakMap<I18nRuntime, I18nConfig>()
const matchers = new WeakMap<I18nRuntime, Matcher>()
const routeLoads = new WeakMap<I18nRuntime, (code: string, base: string | undefined) => Promise<void>>()
const scopedTranslators = new WeakMap<I18nRuntime, (code: HamurLocale, scope: TextScope) => Translator>()

export function configOf(runtime: I18nRuntime): I18nConfig {
  const config = configs.get(runtime)
  if (!config) throw new DiagnosticError(HAMUR_E5843, {})
  return config
}

/** Loads `code` for route `base` through an app's runtime (the route middleware); `undefined` for a runtime that is not bound to an app. */
export const routeLoadOf = (
  runtime: I18nRuntime,
): ((code: string, base: string | undefined) => Promise<void>) | undefined => routeLoads.get(runtime)

/** The locale a request's context names: `locale`, else the `cacheVariant` a cache fork keeps. */
export function contextLocale(
  runtime: I18nRuntime,
  context: { locale?: unknown; cacheVariant?: unknown } | undefined,
): LocaleInfo | undefined {
  if (!context) return undefined
  const byCode = (code: unknown) => runtime.locales.find((locale) => locale.code === code)
  const variant = context.cacheVariant
  return (
    byCode(context.locale) ??
    (typeof variant === "string" && variant.startsWith(LOCALE_VARIANT)
      ? byCode(variant.slice(LOCALE_VARIANT.length))
      : undefined)
  )
}

/** The locale cookie, for a year, on `app.baseURL`. */
export function writeLocaleCookie(app: AppContext, cookie: string, code: string): void {
  const path = app.config.runtimeApp?.baseURL ?? "/"
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : ""
  document.cookie =
    cookie + "=" + encodeURIComponent(code) + "; Path=" + path + "; Max-Age=" + YEAR + "; SameSite=Lax" + secure
}

/** True when a page's locale comes from the request (`no_prefix`, or the host under `locales[].domain`), not from its path. */
export function readsRequestLocale(runtime: I18nRuntime): boolean {
  const config = configs.get(runtime)
  return config?.strategy === "no_prefix" || config?.domains !== undefined
}

/**
 * What a page route answers on a host of `code`: `true` renders it, a string is the app path (query kept) of the
 * host locale's localized copy that an original answers `301` with, and `false` is another locale's copy, a 404.
 */
export function domainRoute(
  runtime: I18nRuntime,
  route: { name?: string | null; params: Record<string, string | string[]>; query: Record<string, string | string[]> },
  code: HamurLocale,
): boolean | string {
  const config = configOf(runtime)
  if (!config.domains || !route.name) return true
  const base = routeBaseName(route.name)
  const own = route.name === base ? config.defaultLocale : route.name.slice(base.length + 3)
  const patterns = config.routes[base]
  if (!patterns || patterns[code] === patterns[own]) return true
  if (own !== config.defaultLocale) return false
  return runtime.localePath({ name: base, params: route.params, query: route.query }, code)
}

/** The page `path` (below `app.baseURL`) names when that locale's copy is `false`: the base route name, the code and the params. */
export function missingCopyOf(
  runtime: I18nRuntime,
  path: string,
): { name: string; code: string; params: Record<string, string | string[]> } | undefined {
  const { missing } = configOf(runtime)
  if (!missing || Object.keys(missing).length === 0) return undefined
  const match = matchers.get(runtime)?.matchPath(path)
  return match && missing[match.name]?.includes(match.code) ? match : undefined
}

/** The base route name and params of the page at `path` (below `app.baseURL`). */
export const routeAt = (
  runtime: I18nRuntime,
  path: string,
): { name: string; params: Record<string, string | string[]> } | undefined => {
  const match = matchers.get(runtime)?.matchPath(path)
  return match && { name: match.name, params: match.params }
}

/** Whether the copy of route `name` in `code` is `false`, so it has a path but no page. */
export const copyMissing = (runtime: I18nRuntime, name: string, code: string): boolean =>
  configOf(runtime).missing?.[name]?.includes(code) === true

type Query = Record<string, string | string[]>

function queryString(query: Query | undefined): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {}))
    for (const item of Array.isArray(value) ? value : [value]) search.append(key, item)
  const text = search.toString()
  return text ? `?${text}` : ""
}

const hashOf = (hash: string | undefined) => (!hash ? "" : hash.startsWith("#") ? hash : `#${hash}`)

function splitHref(href: string): { path: string; rest: string } {
  const index = href.search(/[?#]/)
  return index === -1 ? { path: href, rest: "" } : { path: href.slice(0, index), rest: href.slice(index) }
}

export const routeBaseName = (name: string): string => {
  const index = name.indexOf("___")
  return index === -1 ? name : name.slice(0, index)
}

/** The runtime `useTranslation(ctx)` of `@hamur/i18n/load` reads, which the app plugin holds: the process's on the server, the app's in the browser. */
export const loadRuntime: { current?: I18nRuntime } = {}

/** `app.i18n` over the route table and the resolved locales. */
export function createI18nRuntime(config: I18nConfig): I18nRuntime {
  const matcher = createMatcher(config)
  const byCode = new Map<string, LocaleInfo>(config.locales.map((locale) => [locale.code, locale]))
  const defaultLocale = byCode.get(config.defaultLocale)!
  const copies = new Set(config.copies)
  const single = config.strategy === "no_prefix"
  const prefixes = (code: string) =>
    copies.has(code) && !(config.strategy === "prefix_and_default" && code === config.defaultLocale)
  const translatorOf = createTranslators({
    defaultLocale,
    fallback: config.fallback ?? "default",
    locales: config.locales,
    timeZone: config.timeZone ?? "UTC",
    dev: (import.meta as { dev?: boolean }).dev === true,
    store: messageStore,
  })
  const localeFor = (code: string): LocaleInfo => {
    const locale = byCode.get(code)
    if (!locale) throw new DiagnosticError(HAMUR_E5842, { code })
    return locale
  }
  const firstSegment = (path: string) => /^\/?([^/?#]*)/.exec(path)![1]!
  const runtime: I18nRuntime = {
    locales: config.locales,
    defaultLocale,
    timeZone: config.timeZone ?? "UTC",
    locale: defaultLocale,
    async setLocale(code) {
      localeFor(code)
      throw new DiagnosticError(HAMUR_E5844, { name: "setLocale" })
    },
    localeOf(path) {
      const segment = firstSegment(path)
      return copies.has(segment) ? byCode.get(segment)! : defaultLocale
    },
    load: (code) => loadMessages(localeFor(code).code),
    translator: (code) => translatorOf(localeFor(code)),
    localePath(to, code) {
      localeFor(code)
      if (typeof to === "string") {
        if (single) return to
        const { path, rest } = splitHref(to)
        const match = matcher.matchPath(path)
        return match ? matcher.buildPath(match.name, code, match.params) + rest : to
      }
      const location = to as I18nRouteLocation
      const name = routeBaseName(location.name)
      if (!config.routes[name]) throw new DiagnosticError(HAMUR_E5845, { name: location.name })
      return (
        matcher.buildPath(name, single ? config.defaultLocale : code, location.params) +
        queryString(location.query) +
        hashOf(location.hash)
      )
    },
    switchLocalePath(route, code) {
      localeFor(code)
      const rest = queryString(route.query) + hashOf(route.hash)
      if (single) return route.path + rest
      const name = route.name ? routeBaseName(route.name) : undefined
      if (name && config.routes[name]) return matcher.buildPath(name, code, route.params) + rest
      const segments = route.path.split("/").filter(Boolean)
      if (copies.has(segments[0]!)) segments.shift()
      if (prefixes(code)) segments.unshift(code)
      return `/${segments.join("/")}${rest}`
    },
    absoluteLocalePath() {
      throw new DiagnosticError(HAMUR_E5844, { name: "absoluteLocalePath" })
    },
    allLocalePaths() {
      throw new DiagnosticError(HAMUR_E5844, { name: "allLocalePaths" })
    },
    routeBaseName,
    preferredLocaleList: () => negotiateAll((globalThis.navigator?.languages ?? []).join(","), config.locales),
  }
  configs.set(runtime, config)
  matchers.set(runtime, matcher)
  scopedTranslators.set(runtime, (code, scope) => translatorOf(localeFor(code), scope))
  return runtime
}

/** `path` of locale `code` for a reader of locale `current`: absolute on the domain of `code` when `i18n.domains` gives it another host. */
export function onDomain(
  { domains }: Pick<I18nConfig, "domains">,
  path: string,
  code: string,
  current: string,
  baseURL: string,
): string {
  if (!domains || code === current || !path.startsWith("/")) return path
  return domains[code] + baseURL.replace(/\/$/, "") + path
}

type LocaleRoute = Parameters<I18nRuntime["switchLocalePath"]>[0]

/** `app.modulePayload.i18n`: the table of formatted texts and, when the locale comes from the request, the locale the server rendered. */
interface I18nPayload {
  texts?: FormattedTexts
  locale?: string
}

export interface AppLocaleOptions {
  /** On the client, the app path the document was loaded at. */
  path?: string
  /** On the client, the document's `?locale` value: under `no_prefix` the cookie keeps the locale it chose. */
  queryLocale?: string
  /** `navigateTo` of `hamur/app`. */
  navigate?: (to: string) => Promise<unknown>
  /** The navigator's `refresh()`: `refreshData()` of `hamur/app`. */
  refresh?: () => Promise<void>
  /** Loads the run-time catalog of a locale beside its chunks, when `i18n.catalog` is set. */
  catalog?: (code: string) => Promise<void>
  /** On the client, the route shown before any `page:start`: an island page's, which has no navigator. */
  route?: LocaleRoute
  /** On an island page every `page:start` (a swap) brings the formatted texts of its own payload, so none drops them. */
  keepTexts?: boolean
}

/**
 * `i18n` with translators bound to `app`. On the server they record what `n`, `d` and plurals print in
 * `app.modulePayload.i18n.texts` from the page render's `page:start`, and an error page starts a table of its own at `page:error`;
 * on the client they read it until the first navigation after `app:mounted`. `locale` and `setLocale` of this app.
 */
export function forApp(
  i18n: I18nRuntime,
  app: AppContext,
  server = import.meta.server === true,
  options: AppLocaleOptions = {},
): I18nRuntime {
  const translatorOf = scopedTranslators.get(i18n)
  if (!translatorOf) throw new DiagnosticError(HAMUR_E5843, {})
  const config = configOf(i18n)
  const single = config.strategy === "no_prefix"
  const { domains } = config
  const fromRequest = single || domains !== undefined
  const known = (code: unknown) => i18n.locales.find((locale) => locale.code === code)
  let recording = false
  const payload = () => app.modulePayload.i18n as I18nPayload | undefined
  const entry = (): I18nPayload => {
    const found = payload()
    if (found) return found
    const made: I18nPayload = {}
    app.modulePayload.i18n = made
    return made
  }
  const dropTexts = () => {
    const found = payload()
    if (!found) return
    delete found.texts
    if (found.locale === undefined) delete app.modulePayload.i18n
  }
  const read = () => payload()?.texts
  const texts: FormatterTexts = server
    ? {
        read,
        get write() {
          return recording
        },
        create: () => (entry().texts = {}),
      }
    : { read, write: false }
  const scope: TextScope = { owner: app, texts }
  const loadRoute = (code: string, base: string | undefined): Promise<void> => {
    const files = loadRouteMessages(code, base)
    return options.catalog ? Promise.all([files, options.catalog(code)]).then(() => undefined) : files
  }
  let route: LocaleRoute | undefined = options.route
  let chosen = fromRequest && !server ? known(payload()?.locale) : undefined
  const startPath = options.path ?? "/"
  if (single && chosen && config.cookie && options.queryLocale === chosen.code)
    writeLocaleCookie(app, config.cookie, chosen.code)
  const requested = () => (server ? contextLocale(i18n, app.event?.context) : undefined)
  const current = (): LocaleInfo => {
    if (fromRequest) return chosen ?? requested() ?? i18n.defaultLocale
    if (route) return i18n.localeOf(route.path)
    return requested() ?? i18n.localeOf(startPath)
  }
  const located = (code: string, path: string): string =>
    onDomain(config, path, code, current().code, app.config.runtimeApp?.baseURL ?? config.baseURL ?? "/")
  const originOf = (code: string, name: string): string => {
    const origin = domains?.[code] ?? siteConfigOf(app).url
    if (origin === undefined) throw new DiagnosticError(HAMUR_E5846, { name })
    return origin.replace(/\/$/, "")
  }
  const absolute = (to: string | I18nRouteLocation, code: HamurLocale, name: string): string => {
    const path = i18n.localePath(to, code)
    if (!path.startsWith("/")) return path
    return originOf(code, name) + (app.config.runtimeApp?.baseURL ?? config.baseURL ?? "/").replace(/\/$/, "") + path
  }
  const baseOf = (to: string | I18nRouteLocation): string | undefined =>
    typeof to === "string" ? matchers.get(i18n)?.matchPath(splitHref(to).path)?.name : routeBaseName(to.name)
  const runtime: I18nRuntime = {
    ...i18n,
    translator: (code) => translatorOf(code, scope),
    absoluteLocalePath: (to, code) => absolute(to, code ?? current().code, "absoluteLocalePath"),
    allLocalePaths(to) {
      const base = baseOf(to)
      return i18n.locales
        .filter((locale) => base === undefined || !copyMissing(i18n, base, locale.code))
        .map(({ code, language }) => ({ code, language, url: absolute(to, code, "allLocalePaths") }))
    },
    preferredLocaleList: () =>
      server
        ? negotiateAll(app.event?.request.headers.get("accept-language"), config.locales)
        : i18n.preferredLocaleList(),
    localePath: (to, code) => located(code, i18n.localePath(to, code)),
    switchLocalePath: (to, code) => located(code, i18n.switchLocalePath(to, code)),
    get locale() {
      return current()
    },
    load(code) {
      const locale = known(code)
      if (!locale) return Promise.reject(new DiagnosticError(HAMUR_E5842, { code }))
      return loadRoute(
        locale.code,
        route?.name ? routeBaseName(route.name) : matchers.get(i18n)?.matchPath(startPath)?.name,
      )
    },
    async setLocale(code) {
      const locale = known(code)
      if (!locale) throw new DiagnosticError(HAMUR_E5842, { code })
      if (!single) {
        if (!options.navigate) throw new DiagnosticError(HAMUR_E5847, {})
        await options.navigate(
          runtime.switchLocalePath(route ?? { path: startPath, params: {}, query: {}, hash: "" }, code),
        )
        return
      }
      await runtime.load(code)
      chosen = locale
      if (server) {
        if (app.event)
          Object.assign(app.event.context, { locale: locale.code, cacheVariant: LOCALE_VARIANT + locale.code })
        entry().locale = locale.code
        return
      }
      if (config.cookie) writeLocaleCookie(app, config.cookie, locale.code)
      await options.refresh?.()
    },
  }
  configs.set(runtime, config)
  routeLoads.set(runtime, loadRoute)
  scopedTranslators.set(runtime, translatorOf)
  app.hooks.hook("page:start", (to) => {
    if (typeof to?.path === "string")
      route = { path: to.path, name: to.name, params: to.params ?? {}, query: to.query ?? {}, hash: to.hash ?? "" }
  })
  if (server) {
    app.hooks.hook("page:start", () => {
      recording = true
      if (fromRequest) entry().locale = current().code
    })
    app.hooks.hook("page:error", () => {
      dropTexts()
      recording = true
    })
  } else {
    let mounted = false
    app.hooks.hook("app:mounted", () => {
      mounted = true
    })
    app.hooks.hook("page:start", (_route, info) => {
      if (mounted && !info?.refresh && !options.keepTexts) dropTexts()
    })
  }
  return runtime
}
