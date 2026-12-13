/// <reference path="../env.d.ts" />
import type { ResolvedRoute } from "hamur/adapter"
import { addLinkResolver, definePlugin, navigateTo, refreshData, withoutBase } from "hamur/app"
import * as options from "#hamur/i18n/options"
import catalog from "#hamur/i18n/catalog"
import chunks from "#hamur/i18n/chunks"
import loaders, { routes as routeLoaders } from "#hamur/i18n/loaders"
import { aliases, copies, domains, missing, routes, server as serverRoutes } from "#hamur/i18n/routes"
import { serverCatalog } from "./catalog-loader.ts"
import { applyLocaleHead, commitLocaleHead } from "./head.ts"
import { i18nLinkResolver, serverRouteMatcher } from "./link.ts"
import { createI18nRuntime, forApp, loadRuntime, readsRequestLocale, routeBaseName } from "./locale.ts"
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
messageStore.install(loaders, chunks, routeLoaders)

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
  const runtime = forApp(i18n, app, server, {
    ...(path === undefined ? {} : { path }),
    ...(queryLocale === null ? {} : { queryLocale }),
    navigate: (to) => (/^https?:\/\//.test(to) ? navigateTo(to, { external: true }) : navigateTo(to)),
    refresh: () => refreshData(),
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
  app.hooks.hook("page:start", async (route) => {
    if (!server) failed = false
    shown = route
    const { code } = readsRequestLocale(i18n) ? runtime.locale : i18n.localeOf(route.path)
    preloadMessages(app, code, route.name ? routeBaseName(route.name) : undefined)
    if (server && loadCatalog) {
      await loadCatalog(code)
      preloadCatalog(app, baseURL, code, versions()?.[code])
    }
    applyLocaleHead(app, route, failed)
  })
  app.hooks.hook("page:finish", () => commitLocaleHead(app))
  if (options.localizeLinks) addLinkResolver(app, i18nLinkResolver(runtime, serverMatcher))
  return { provide: { i18n: runtime } }
})
