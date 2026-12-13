/// <reference path="../env.d.ts" />
import type { ResolvedRoute } from "hamur/adapter"
import { addLinkResolver, definePlugin, navigateTo, refreshData, withBase, withoutBase } from "hamur/app"
import * as options from "#hamur/i18n/options"
import catalog from "#hamur/i18n/catalog"
import chunks, { islands as islandChunks } from "#hamur/i18n/chunks"
import loaders, { islandPages, islands as islandLoaders, routes as routeLoaders } from "#hamur/i18n/loaders"
import { aliases, copies, domains, missing, routes, server as serverRoutes } from "#hamur/i18n/routes"
import { serverCatalog } from "./catalog-loader.ts"
import { applyLocaleHead, commitLocaleHead } from "./head.ts"
import { i18nLinkResolver, serverRouteMatcher } from "./link.ts"
import { createI18nRuntime, forApp, loadRuntime, readsRequestLocale, routeAt, routeBaseName } from "./locale.ts"
import { loadAllMessages, messageStore, preloadCatalog, preloadMessages } from "./messages.ts"

const i18n = createI18nRuntime({
  locales: options.locales,
  defaultLocale: options.defaultLocale,
  strategy: options.strategy,
  cookie: options.cookie,
  baseURL: options.baseURL,
  timeZone: options.timeZone,
  fallback: options.fallback,
  copies,
  routes,
  aliases,
  missing,
  ...(domains ? { domains } : {}),
})
const serverMatcher = serverRouteMatcher(serverRoutes)
messageStore.install(loaders, chunks, routeLoaders, {
  pages: islandPages,
  loaders: islandLoaders,
  chunks: islandChunks,
})

export default definePlugin(async (app) => {
  const server = import.meta.server === true
  const path = server ? undefined : withoutBase(location.pathname, app.config.runtimeApp?.baseURL ?? options.baseURL)
  const queryLocale = server ? null : new URLSearchParams(location.search).get("locale")
  const baseURL = app.config.runtimeApp?.baseURL ?? options.baseURL
  const remote = catalog && (server ? serverCatalog() : catalog)
  const versions = () => app.modulePayload.i18nCatalog as Record<string, string> | undefined
  const loadCatalog = remote
    ? async (code: string) => {
        const version = await remote(code, {
          event: app.event,
          baseURL,
          version: server ? undefined : versions()?.[code],
        })
        if (server && version !== undefined) app.modulePayload.i18nCatalog = { ...versions(), [code]: version }
      }
    : undefined
  // An island page has no navigator and no page:start before its islands: its route is the one its path matches.
  const matched = path === undefined ? undefined : routeAt(i18n, path)
  const islandPage = matched !== undefined && islandPages.includes(matched.name)
  const loadDocument = (to: string) => {
    location.assign(/^https?:\/\//.test(to) ? to : withBase(to, baseURL))
    return Promise.resolve()
  }
  const runtime = forApp(i18n, app, server, {
    ...(path === undefined ? {} : { path }),
    ...(queryLocale === null ? {} : { queryLocale }),
    navigate: islandPage
      ? loadDocument
      : (to) => (/^https?:\/\//.test(to) ? navigateTo(to, { external: true }) : navigateTo(to)),
    refresh: islandPage ? () => Promise.resolve(location.reload()) : () => refreshData(),
    ...(islandPage
      ? {
          route: { path: path!, ...matched, query: queryOf(location.search), hash: location.hash },
          keepTexts: true,
        }
      : {}),
    ...(loadCatalog ? { catalog: loadCatalog } : {}),
  })
  loadRuntime.current = server ? i18n : runtime
  if (server) await loadAllMessages()
  else await runtime.load(runtime.locale.code)
  let failed = false
  let shown: ResolvedRoute | undefined
  app.hooks.hook("page:error", () => {
    failed = true
    if (server || !shown) return
    applyLocaleHead(app, shown, true)
    commitLocaleHead(app)
  })
  const codeOf = (route: ResolvedRoute) => (readsRequestLocale(i18n) ? runtime.locale : i18n.localeOf(route.path)).code
  const baseOf = (route: ResolvedRoute) => (route.name ? routeBaseName(route.name) : undefined)
  const onIslandPage = (route: ResolvedRoute) => {
    const base = baseOf(route)
    return base !== undefined && islandPages.includes(base)
  }
  app.hooks.hook("page:start", async (route) => {
    if (!server) failed = false
    shown = route
    const code = codeOf(route)
    // An island page's islands load their messages only where it runs this plugin, which the server knows once it rendered.
    if (!server || !onIslandPage(route)) preloadMessages(app, code, baseOf(route))
    if (server && loadCatalog) {
      await loadCatalog(code)
      preloadCatalog(app, baseURL, code, versions()?.[code])
    }
    applyLocaleHead(app, route, failed)
    // A swap on an island page: its islands hydrate after this, so they need the new page's messages.
    if (!server && islandPage) await runtime.load(code)
  })
  app.hooks.hook("page:finish", () => commitLocaleHead(app))
  if (server)
    app.hooks.hook("app:rendered", ({ route, islandPlugins }) => {
      if (onIslandPage(route) && islandPlugins?.includes(options.pluginFile))
        preloadMessages(app, codeOf(route), baseOf(route))
    })
  if (options.localizeLinks) addLinkResolver(app, i18nLinkResolver(runtime, serverMatcher))
  return { provide: { i18n: runtime } }
})

function queryOf(search: string): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {}
  for (const [key, value] of new URLSearchParams(search)) {
    const held = query[key]
    query[key] = held === undefined ? value : Array.isArray(held) ? [...held, value] : [held, value]
  }
  return query
}
