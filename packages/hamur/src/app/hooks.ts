import type { Payload, ResolvedRoute } from "../adapter/types.ts"
import type { AppContext } from "./app.ts"
import type { HamurError } from "./error.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import type { ChunkErrorInfo } from "./chunk.ts"
import type { NavigationType } from "./navigation.ts"
import type { ViewTransitionHandle } from "./view-transition-option.ts"
import type { WireLogRecord } from "../log/wire.ts"
import type { WebVitalMetric } from "./web-vitals.ts"

/** In the browser: `action` and `startTime` (`performance.now()` when the navigation started) on `page:start` and `page:finish`, `duration` on `page:finish`. */
export interface PageHookInfo {
  refresh?: true
  action?: "push" | "replace" | "pop" | "refresh"
  startTime?: number
  duration?: number
}

/** What `page:beforeNavigate` gets. */
export interface BeforeNavigateInfo {
  from: ResolvedRoute | null
  to: ResolvedRoute | null
  type: NavigationType
}

/** App hooks. */
export interface AppHooks {
  "app:created": (app: AppContext) => void | Promise<void>
  "app:adapter": (instance: unknown, app: AppContext) => void | Promise<void>
  "app:mounted": (app: AppContext) => void | Promise<void>
  /** Client only: once, after `app:adapter` and before the first `hydrate` or `mount`. */
  "app:beforeMount": (app: AppContext) => void | Promise<void>
  /** Client only: each prefetch that starts a fetch, from a `Link` or `useRouter().prefetch(to)`; `to` is the app path. */
  "link:prefetch": (to: string) => void | Promise<void>
  /** Client only: when the navigator starts a navigation's loads, whatever `app.navigation.pendingMs` is. */
  "page:loading:start": () => void | Promise<void>
  /** Client only: when those loads settled, also on an error or a cancel. */
  "page:loading:end": () => void | Promise<void>
  /** Before `refreshData(keys)` or `router.refresh()` runs the loads again; `keys` as given, `undefined` for `router.refresh()`. */
  "app:data:refresh": (keys?: string[]) => void | Promise<void>
  /** After `clearError(options)` cleared the error store and before its redirect. */
  "app:error:cleared": (options: { redirect?: string }) => void | Promise<void>
  /** `info.refresh` is set for `refresh()` and the revalidation after an action. */
  "page:start": (route: ResolvedRoute, info?: PageHookInfo) => void | Promise<void>
  "page:finish": (route: ResolvedRoute, info?: PageHookInfo) => void | Promise<void>
  /** Both sides: once per navigation and for the first page, after its loads resolved and before its render or `adapter.update`; `data` is keyed by route name, as `payload.data`. */
  "page:data": (ctx: { route: ResolvedRoute; data: Record<string, unknown> }) => void | Promise<void>
  /** Client only: before the guards of a navigation; it cannot cancel. */
  "page:beforeNavigate": (info: BeforeNavigateInfo) => void | Promise<void>
  /** Client only: after a client navigation committed and scrolled. */
  "page:rendered": (route: ResolvedRoute) => void | Promise<void>
  /** Client only: once the enter of a page or layout transition ended. */
  "page:transition:finish": (route: ResolvedRoute) => void | Promise<void>
  /** Client only: once per view transition, right after `document.startViewTransition` returned. */
  "page:view-transition:start": (transition: ViewTransitionHandle) => void | Promise<void>
  /** Client only: the model context's `toolchange` event, after this page or another script registered or unregistered a WebMCP tool. */
  "tools:change": () => void | Promise<void>
  "page:error": (error: HamurError) => void | Promise<void>
  /**
   * Server only: after the adapter render, before the document is joined; `html` is absent for a streamed body. On an island
   * page, `islandPlugins` lists the `file` of each client plugin the page runs, as `addAppPlugin` returns it.
   */
  "app:rendered": (ctx: {
    html?: string
    payload: Payload
    route: ResolvedRoute
    islandPlugins?: readonly string[]
  }) => void | Promise<void>
  /** Client only: every client error that reaches the navigator or an adapter's root error hook; `island` names the island of source `island`. */
  "app:error": (error: HamurError, info: { source: AppErrorSource; island?: string }) => void | Promise<void>
  /** Client only, `hamur dev`: the server log records of this document request, before the `[ssr]` group prints (`devServer.ssrLogs`). */
  "app:ssrLogs": (records: WireLogRecord[]) => void | Promise<void>
  /** Client only: a chunk import that failed twice, before the reload or the error page. */
  "app:chunkError": (info: ChunkErrorInfo) => void | Promise<void>
  /** Client only: each web vital once it is final, after a listener registered with `reportWebVitals` loaded the collector, or `server.clientReports.vitals` did. */
  "app:vital": (metric: WebVitalMetric) => void | Promise<void>
  /** Client only, production: once per document, when the version file names another build id than the tab runs. */
  "app:update": (info: { buildId: string; time: number }) => void | Promise<void>
}
