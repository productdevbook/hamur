import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { hasPathRules } from "./client-paths.ts"
import { opensByDocument } from "../fixed-params.ts"
import { type ClientFeatures, asksTransition, asksViewTransition, asksKeepAlive } from "../../app/features.ts"
import type { RouteRecord } from "../../scan/types.ts"
import { runsInBrowser } from "../../shared/page-reads.ts"
import { appRules } from "../../shared/route-rules.ts"
import { runtimeName } from "../../presets/index.ts"
import { bundlesOnce } from "../client-bundle.ts"
import { REGISTER_SW, registrationMode } from "../service-worker.ts"
import { serverIslandsImport, serverIslandsOption, startDocumentsImport, startDocumentsOption } from "../islands.ts"
import { documentStyleImports } from "../server-only-pages.ts"
import { discoversLazily, partitionRoutes } from "../route-manifest.ts"
import { scopedApp, globalAccess, appGlobal } from "../../shared/app-id.ts"
import {
  globalCssImports,
  usesWebmcp,
  startsOnEvent,
  appRootImport,
  reportsImport,
  webmcpImport,
  RUNTIME,
  objectLines,
  appRootOption,
  resumes,
  appHeadOption,
} from "../module-parts.ts"

const q = JSON.stringify

const APP_HISTORY = join(import.meta.dir, "../../app/history.ts")

/**
 * The dev client entry's global CSS and plugins, written after the app root: Bun's dev server links CSS by walking each file's
 * imports last first (`IncrementalGraph.trace_imports` over the edge list `process_edge_attachment` prepends to), so these
 * stylesheets come before the app root's, as the global CSS does in a build.
 */
export const devGlobalImports = (hamur: HamurContext): string[] => [
  `import middleware from "#hamur/middleware";`,
  `import errorPage, { meta as errorPageMeta } from "#hamur/error-page";`,
  `import plugins from "#hamur/plugins";`,
  ...globalCssImports(hamur),
]

/** The client entry's imports for `app/router.options.ts` and `app.history: "hash"`. */
export const routerImports = (hamur: HamurContext): string[] => [
  `import routerOptions from "#hamur/router-options";`,
  ...(hamur.options.app.history === "hash" ? [`import { hashHistory } from ${q(APP_HISTORY)};`] : []),
]

export const routerOptionLines = (hamur: HamurContext): string[] => [
  "caseSensitive: app.caseSensitive",
  "scrollBehavior: routerOptions.scrollBehavior",
  ...(hamur.options.app.history === "hash" ? ["history: hashHistory(app.baseURL)"] : []),
]

export const reportsOption = (hamur: HamurContext): string[] => (hamur.options.server.clientReports ? ["reports"] : [])

const FEATURE_FILES: Record<Exclude<keyof ClientFeatures, "routeRules" | "keepAliveOutlet">, string> = {
  slots: join(import.meta.dir, "../../app/navigator/slots.ts"),
  fixedParams: join(import.meta.dir, "../../app/fixed-params.ts"),
  pathRules: join(import.meta.dir, "../../app/path-rules.ts"),
  plugins: join(import.meta.dir, "../../app/plugin.ts"),
  transitions: join(import.meta.dir, "../../app/transition.ts"),
  viewTransitions: join(import.meta.dir, "../../app/view-transition.ts"),
  keepAlive: join(import.meta.dir, "../../app/keepalive.ts"),
  offlineRetry: join(import.meta.dir, "../../app/offline-retry.ts"),
  refresh: join(import.meta.dir, "../../app/navigator/refresh.ts"),
  shallow: join(import.meta.dir, "../../app/navigator/shallow.ts"),
  intercepts: join(import.meta.dir, "../../app/navigator/intercept.ts"),
  pendingComponents: join(import.meta.dir, "../../app/navigator/pending.ts"),
  loaders: join(import.meta.dir, "../../app/navigator/loaders.ts"),
  loads: join(import.meta.dir, "../../app/navigator/loads.ts"),
  readsChunk: join(import.meta.dir, "../../app/navigator/reads-chunk.ts"),
  reads: join(import.meta.dir, "../../app/navigator/reads.ts"),
  serverHTML: join(import.meta.dir, "../../app/server-component.ts"),
  documentRoutes: join(import.meta.dir, "../../app/navigator/document-routes.ts"),
  navigate: join(import.meta.dir, "../../app/navigator/engine.ts"),
  pageScripts: join(import.meta.dir, "../../app/page-scripts.ts"),
}

/** Every route record, with the pages and intercepting routes of each slot. */
const everyRoute = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...everyRoute(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...everyRoute(slot.routes), ...everyRoute(slot.intercepts)]),
  ])

/** The browser reads every page's data from its payload file and runs no `load`. */
const readsPrerendered = ({ options }: HamurContext): boolean =>
  runtimeName(options.preset) === "static" && !options.dev && options.app.history !== "hash"

/**
 * The features the config turns on, which the entry imports statically; route-rule app options only with a rule that
 * sets one, intercepting routes, pending components, the cache of `load` data, server-only pages and pages entered by a
 * document only when the route tree or a layout has one, and all of these always in dev, where a page's `meta.rules` or a new
 * file can add one; what runs the `load`s only with `runsLoadsAtStart`, and what runs the pages' `reads` only where the server
 * renders no page.
 */
function configuredFeatures(hamur: HamurContext, runsLoadsAtStart: boolean): Array<keyof ClientFeatures> {
  const { app, dev, ssr } = hamur.options
  const routes = dev ? [] : everyRoute(hamur.routes)
  const slots = routes.flatMap((route) => Object.values(route.slots ?? {}))
  const loads =
    dev || routes.some((route) => route.hasLoader || route.loader) || hamur.layouts.some((layout) => layout.loader)
  const reads = dev || [...routes, ...hamur.layouts].some((record) => runsInBrowser(record.reads))
  return [
    ...(routes.some((route) => route.fixedParams && !opensByDocument(hamur, route)) ? (["fixedParams"] as const) : []),
    ...(!dev && hasPathRules(hamur) ? (["pathRules"] as const) : []),
    ...(!dev && hamur.plugins.length ? (["plugins"] as const) : []),
    ...(asksTransition(app, {}) ? (["transitions"] as const) : []),
    ...(asksViewTransition(app.viewTransition, undefined, undefined) ? (["viewTransitions"] as const) : []),
    ...(asksKeepAlive({}, app.keepalive) ? (["keepAlive"] as const) : []),
    ...(asksKeepAlive({}, app.keepalive) && hamur.adapter.keepAliveOutlet ? (["keepAliveOutlet"] as const) : []),
    ...(app.offlineRetry ? (["offlineRetry"] as const) : []),
    ...(dev || Object.keys(appRules(hamur.routeRules)).length ? (["routeRules"] as const) : []),
    ...(typeof app.data.refreshOnFocus === "number" || app.data.refreshOnReconnect ? (["refresh"] as const) : []),
    ...(dev || slots.some((slot) => slot.intercepts.length)
      ? (["intercepts"] as const)
      : slots.length
        ? (["slots"] as const)
        : []),
    ...(dev || routes.some((route) => route.pending) ? (["pendingComponents"] as const) : []),
    ...(loads ? (["loaders"] as const) : []),
    ...(loads && runsLoadsAtStart ? (["loads"] as const) : []),
    ...(reads ? (["readsChunk"] as const) : []),
    ...(reads && (dev || ssr === false) ? (["reads"] as const) : []),
    ...(dev || routes.some((route) => route.serverOnly) ? (["serverHTML"] as const) : []),
    ...(dev || routes.some((route) => opensByDocument(hamur, route)) ? (["documentRoutes"] as const) : []),
  ]
}

const outletPath = (hamur: HamurContext): string =>
  Bun.resolveSync(hamur.adapter.keepAliveOutlet!, hamur.options.rootDir)

export const featureImports = (hamur: HamurContext, runsLoadsAtStart = true): string[] =>
  configuredFeatures(hamur, runsLoadsAtStart).map((name) =>
    name === "routeRules"
      ? `import { matchAppRule as routeRulesFeature } from ${q(join(import.meta.dir, "../../shared/route-rules.ts"))};`
      : name === "keepAliveOutlet"
        ? `import * as keepAliveOutletFeature from ${q(outletPath(hamur))};`
        : `import * as ${name}Feature from ${q(FEATURE_FILES[name])};`,
  )

/** `features` with what the config turned on, and the loader of the adapter's keep-alive outlet for the page that asks at run time. */
export const featureOption = (hamur: HamurContext, runsLoadsAtStart = true): string[] => {
  const names = configuredFeatures(hamur, runsLoadsAtStart)
  return [
    ...(names.length
      ? [
          `features: { ${names.map((name) => (name === "routeRules" ? "routeRules: { matchAppRule: routeRulesFeature }" : `${name}: ${name}Feature`)).join(", ")} }`,
        ]
      : []),
    ...(hamur.adapter.keepAliveOutlet ? [`loadKeepAliveOutlet: () => import(${q(outletPath(hamur))})`] : []),
  ]
}

/** `offlineRetry: true` for `start` when `app.offlineRetry` is on. */
export const offlineRetryOption = (hamur: HamurContext): string[] =>
  hamur.options.app.offlineRetry ? ["offlineRetry: true"] : []

export const webmcpOption = (hamur: HamurContext): string[] => (usesWebmcp(hamur) ? ["webmcp"] : [])

/** The browser runs a load file's code before the first page shows: a document with no server render runs its `load`s, and every one a `head` export. */
async function loadsAtStart(hamur: HamurContext): Promise<boolean> {
  if (hamur.options.dev || hamur.options.ssr === false) return true
  const files = [...everyRoute(hamur.routes), ...hamur.layouts].flatMap(({ loader }) => loader ?? [])
  const heads = await Promise.all(
    [...new Set(files)].map(async (file) => {
      try {
        const source = await Bun.file(file).text()
        return exportScanners.ts.scan(source).exports.includes("head") || /\bexport\s*\*/.test(source)
      } catch {
        return true
      }
    }),
  )
  return heads.includes(true)
}

const exportScanners = { ts: new Bun.Transpiler({ loader: "ts" }), tsx: new Bun.Transpiler({ loader: "tsx" }) }

/** The adapter's client entry exports `hydrationCanBeAborted`, so the client entry holds the clicks before `start`. */
export async function holdsClicks(file: string): Promise<boolean> {
  try {
    return exportScanners[/\.[cm]?ts$/.test(file) ? "ts" : "tsx"]
      .scan(await Bun.file(file).text())
      .exports.includes("hydrationCanBeAborted")
  } catch {
    return false
  }
}

export default {
  id: "#hamur/client-entry",
  source: (hamur) => {
    const { options, adapter } = hamur
    const resolveFromRoot = (specifier: string) => Bun.resolveSync(specifier, options.rootDir)
    return async () => {
      const clientEntry = resolveFromRoot(adapter.clientEntry)
      const onEvent = startsOnEvent(hamur)
      const holds = !onEvent && (await holdsClicks(clientEntry))
      const prerenderedData = readsPrerendered(hamur)
      const runsLoadsAtStart = await loadsAtStart(hamur)
      return [
        ...(options.dev || options.build.clientBundle === "single" || options.build.clientBundle === "inline"
          ? []
          : [`import "#hamur/chunk-graph";`]),
        `import routes, { notFound } from "#hamur/routes";`,
        `import layouts, { loaders as layoutLoaders, searchKeys as layoutSearchKeys, sharedLoaders as layoutSharedLoaders } from "#hamur/layouts";`,
        ...appRootImport(hamur),
        ...(options.dev ? devGlobalImports(hamur) : []),
        `import "#hamur/transport";`,
        `import "#hamur/search-codec";`,
        `import "#hamur/reroute";`,
        `import "#hamur/params";`,
        `import "#hamur/route-paths";`,
        `import paths from "#hamur/client-paths";`,
        ...reportsImport(hamur),
        ...webmcpImport(hamur),
        ...serverIslandsImport(hamur),
        ...startDocumentsImport(hamur),
        ...(bundlesOnce(hamur) ? documentStyleImports(hamur) : []),
        ...(bundlesOnce(hamur) && registrationMode(hamur) !== false ? [`import ${q(REGISTER_SW)};`] : []),
        ...featureImports(hamur, runsLoadsAtStart),
        ...routerImports(hamur),
        `import { app } from "#hamur/config";`,
        `import * as adapter from ${q(clientEntry)};`,
        `import { ${[...(holds ? ["holdClicks"] : []), ...(options.dev ? [] : ["loadAppModules"]), "start"].join(", ")} } from ${q(join(RUNTIME, "client.ts"))};`,
        ...(discoversLazily(hamur)
          ? [`import { createRouteDiscovery } from ${q(join(import.meta.dir, "../../app/route-manifest.ts"))};`]
          : []),
        `import { setChunkErrors } from ${q(join(import.meta.dir, "../../app/chunk.ts"))};`,
        ...(prerenderedData
          ? [`import { setPrerenderedData } from ${q(join(import.meta.dir, "../../app/data.ts"))};`]
          : []),
        ...(holds
          ? [
              `const clicks = holdClicks(app.baseURL, ${q(options.app.history === "hash")}${scopedApp(options.appId) ? ", app.rootId" : ""});`,
            ]
          : []),
        ...(onEvent ? [`const clicks = ${globalAccess(appGlobal("_start", options.appId))}?.clicks;`] : []),
        ...(prerenderedData ? [`setPrerenderedData(true);`] : []),
        `setChunkErrors(app.chunkErrors);`,
        ...(options.dev
          ? []
          : [
              `const modules = await loadAppModules(() => import("#hamur/app-modules")${holds || onEvent ? ", clicks" : ""});`,
            ]),
        `${options.dev ? "" : onEvent ? "export const started = modules && " : "if (modules) "}start(${objectLines([
          "routes",
          "layouts",
          "layoutLoaders",
          "layoutSearchKeys",
          "layoutSharedLoaders",
          "data: app.data",
          ...appRootOption(hamur),
          "notFound",
          "notFoundMode: app.notFoundMode",
          ...(options.dev
            ? ["middleware", "plugins", "errorPage", "errorPageMeta"]
            : [
                "middleware: modules.middleware",
                "plugins: modules.plugins",
                "errorPage: modules.errorPage",
                ...(resumes(hamur) ? [] : ["errorPageMeta: modules.errorPageMeta"]),
              ]),
          "adapter",
          "rootId: app.rootId",
          "baseURL: app.baseURL",
          "buildAssetsDir: app.buildAssetsDir",
          ...(options.dev ? [] : ["cdnURL: app.cdnURL"]),
          "pendingWhenIdle: app.asyncData?.pendingWhenIdle",
          "routeAnnouncer: app.routeAnnouncer",
          "link: app.link",
          "trailingSlash: app.trailingSlash",
          ...routerOptionLines(hamur),
          "linkProtocols: app.linkProtocols",
          "cookieStore: app.cookieStore",
          "crossOrigin: app.crossOrigin",
          "prefetchPreloadTags: app.prefetchPreloadTags",
          "pageTransition: app.pageTransition",
          "layoutTransition: app.layoutTransition",
          "viewTransition: app.viewTransition",
          "keepalive: app.keepalive",
          "navigation: app.navigation",
          "update: app.update",
          "restoreState: app.restoreState",
          "paths",
          ...(holds || onEvent ? ["clicks"] : []),
          ...(resumes(hamur) ? ["resumes: true"] : []),
          ...reportsOption(hamur),
          ...webmcpOption(hamur),
          ...serverIslandsOption(hamur),
          ...startDocumentsOption(hamur),
          ...offlineRetryOption(hamur),
          ...featureOption(hamur, runsLoadsAtStart),
          ...appHeadOption(hamur),
          ...(discoversLazily(hamur)
            ? [
                "discoverRoutes: createRouteDiscovery",
                `routeSegments: ${q([...partitionRoutes(hamur.routes, options.app.caseSensitive).segments.keys()])}`,
              ]
            : []),
        ])}).catch((error) => ${onEvent ? "(console.error(error), Promise.reject(error))" : "console.error(error)"});`,
        "",
      ].join("\n")
    }
  },
} satisfies VirtualModuleSpec
