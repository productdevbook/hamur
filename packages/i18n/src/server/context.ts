/// <reference path="../env.d.ts" />
import { rewrite, type HamurRewrite } from "hamur/app"
import { defineMiddleware, getCookie, getRequestURL, type HamurEvent } from "hamur/server"
import { assertStaticRead, requestHeaders } from "hamur/server/internal"
import { installServerCatalog, serverCatalog } from "../runtime/catalog-loader.ts"
import { fallbackChain } from "../runtime/chain.ts"
import {
  configOf,
  contextLocale,
  copyMissing,
  createI18nRuntime,
  LOCALE_VARIANT,
  missingCopyOf,
  onDomain,
  type I18nConfig,
} from "../runtime/locale.ts"
import { messageStore } from "../runtime/messages.ts"
import { negotiate } from "../runtime/negotiate.ts"
import type { I18nRouteLocation, I18nRuntime, LocaleInfo, HamurLocale, Translator } from "../types.ts"

declare module "hamur/server" {
  interface HamurEventContext {
    locale?: HamurLocale
  }
}

export interface ServerConfig extends I18nConfig {
  /** `app.baseURL`, with its trailing `/`. */
  baseURL: string
  /** The answer at the URL of a copy that is `false`; `"404"` when absent. */
  missingPage?: "404" | "redirect" | "rewrite"
  /** `hamur dev`: a host no domain names falls to the order of `resolve` instead of the default locale. */
  dev?: boolean
}

export interface ServerI18n {
  runtime: I18nRuntime
  /** `app.baseURL`, with its trailing `/`. */
  baseURL: string
  /**
   * Path prefix, `?locale`, cookie, `Accept-Language`, the default; the first that names a locale wins. Under `no_prefix`
   * and with domains a cache fork's `cacheVariant` comes first; with domains the host of `getRequestURL` then decides, and a
   * host no domain names gets the default locale, or the order above in `hamur dev`.
   */
  resolve(event: HamurEvent): LocaleInfo
  /**
   * The door's step: `event.context.locale`, and under `no_prefix` and with domains `cacheVariant`, which a cache fork keeps; `Vary:
   * Cookie, Accept-Language` under `no_prefix` and when no host decided.
   */
  enter(event: HamurEvent): void
  /** The `302` or the `rewrite()` for the URL of a copy that is `false` under `missingPage` `"redirect"` or `"rewrite"`; `undefined` for any other request. */
  missing(event: HamurEvent): Response | HamurRewrite | undefined
}

function firstSegment(pathname: string, baseURL: string): string | undefined {
  const base = baseURL.replace(/\/$/, "")
  let path = pathname
  if (base && (path === base || path.startsWith(`${base}/`))) path = path.slice(base.length)
  return /^\/([^/]*)/.exec(path)?.[1]
}

export function createServerI18n(config: ServerConfig): ServerI18n {
  const runtime = createI18nRuntime(config)
  const byCode = new Map<string, LocaleInfo>(config.locales.map((locale) => [locale.code, locale]))
  const copies = new Set(config.copies)
  const single = config.strategy === "no_prefix"
  const hosts = config.domains
    ? new Map(Object.entries(config.domains).map(([code, origin]) => [new URL(origin).host, byCode.get(code)!]))
    : undefined
  const byRequest = (event: HamurEvent): { locale: LocaleInfo; byHost: boolean } => {
    if (single || hosts) {
      const fromVariant = contextLocale(runtime, { cacheVariant: event.context.cacheVariant })
      if (fromVariant) return { locale: fromVariant, byHost: false }
    }
    if (hosts) {
      const url = getRequestURL(event)
      // TLS termination without trustProxy can leave the other scheme's default port on the URL: http://example.fr:443
      const fromHost =
        hosts.get(url.host) ?? (url.port === "80" || url.port === "443" ? hosts.get(url.hostname) : undefined)
      if (fromHost) return { locale: fromHost, byHost: true }
      if (!config.dev) return { locale: runtime.defaultLocale, byHost: true }
    }
    return { locale: ordered(event), byHost: false }
  }
  const ordered = (event: HamurEvent): LocaleInfo => {
    const segment = firstSegment(event.url.pathname, config.baseURL)
    if (segment !== undefined && copies.has(segment)) return byCode.get(segment)!
    const query = event.url.searchParams.get("locale")
    const fromQuery = query === null ? undefined : byCode.get(query)
    if (fromQuery) return fromQuery
    const cookie = config.cookie ? getCookie(event, config.cookie) : undefined
    const fromCookie = cookie === undefined ? undefined : byCode.get(cookie)
    if (fromCookie) return fromCookie
    assertStaticRead(event, 'the header "accept-language"')
    return negotiate(requestHeaders(event.request).get("accept-language"), config.locales) ?? runtime.defaultLocale
  }
  return {
    runtime,
    baseURL: config.baseURL,
    resolve: (event) => byRequest(event).locale,
    enter(event) {
      const { locale, byHost } = byRequest(event)
      const { code } = locale
      event.context.locale = code
      if (!single && !hosts) return
      event.context.cacheVariant = LOCALE_VARIANT + code
      if (!byHost) event.response.headers.append("vary", "Cookie, Accept-Language")
    },
    missing(event) {
      const mode = config.missingPage ?? "404"
      if (mode === "404" || (event.method !== "GET" && event.method !== "HEAD")) return undefined
      const base = config.baseURL.replace(/\/$/, "")
      const { pathname } = event.url
      if (base && pathname !== base && !pathname.startsWith(base + "/")) return undefined
      const match = missingCopyOf(runtime, pathname.slice(base.length) || "/")
      if (!match) return undefined
      const holder = byCode.get(
        fallbackChain(config.fallback, config.defaultLocale, match.code).find(
          (code) => !copyMissing(runtime, match.name, code),
        ) ?? config.defaultLocale,
      )!
      const target = runtime.localePath({ name: match.name, params: match.params }, holder.code)
      if (mode === "rewrite") return rewrite(target)
      const headers = new Headers(event.response.headers)
      headers.set("location", base + target + event.url.search)
      return new Response(null, { status: 302, headers })
    },
  }
}

export interface ServerTranslation {
  locale: LocaleInfo
  /** `t.dynamic(key, args?)` reads a run-time key. */
  t: Translator["t"] & { dynamic: Translator["dynamic"] }
  n: Translator["n"]
  d: Translator["d"]
}

const localeOf = ({ runtime, resolve }: ServerI18n, event: HamurEvent): LocaleInfo =>
  runtime.locales.find((locale) => locale.code === event.context.locale) ?? resolve(event)

export function localePathOf(
  server: ServerI18n,
  event: HamurEvent,
  to: string | I18nRouteLocation,
  code: HamurLocale,
): string {
  const { runtime, baseURL } = server
  return onDomain(configOf(runtime), runtime.localePath(to, code), code, localeOf(server, event).code, baseURL)
}

export async function translationOf(
  server: ServerI18n,
  event: HamurEvent,
  code: HamurLocale = localeOf(server, event).code,
): Promise<ServerTranslation> {
  const { runtime } = server
  const catalog = serverCatalog()
  await Promise.all([runtime.load(code), catalog?.(code, { event, baseURL: server.baseURL })])
  const { locale, t, n, d, dynamic } = runtime.translator(code)
  return {
    locale,
    t: Object.assign(
      ((key: string, ...args: unknown[]) =>
        (t as (key: string, ...args: unknown[]) => string)(key, ...args)) as Translator["t"],
      { dynamic },
    ),
    n,
    d,
  }
}

let server: Promise<ServerI18n> | undefined

async function loadServer(): Promise<ServerI18n> {
  const [options, table, loaders, chunks, catalog] = await Promise.all([
    import("#hamur/i18n/options"),
    import("#hamur/i18n/routes"),
    import("#hamur/i18n/loaders"),
    import("#hamur/i18n/chunks"),
    import("#hamur/i18n/catalog-server"),
  ])
  messageStore.install(loaders.default, chunks.default, loaders.routes, {
    pages: loaders.islandPages,
    loaders: loaders.islands,
    chunks: chunks.islands,
  })
  const loader = catalog.default
  if (loader) installServerCatalog(loader)
  return createServerI18n({
    locales: options.locales,
    defaultLocale: options.defaultLocale,
    strategy: options.strategy,
    cookie: options.cookie,
    timeZone: options.timeZone,
    fallback: options.fallback,
    missingPage: options.missingPage,
    baseURL: options.baseURL,
    copies: table.copies,
    routes: table.routes,
    aliases: table.aliases,
    missing: table.missing,
    ...(table.domains ? { domains: table.domains } : {}),
    dev: (import.meta as { dev?: boolean }).dev === true,
  })
}

export const serverI18n = (): Promise<ServerI18n> => (server ??= loadServer())

export const localeStep = defineMiddleware(async ({ event }) => {
  const i18n = await serverI18n()
  i18n.enter(event)
  return i18n.missing(event)
})
