import type { Hooks } from "../hooks/index.ts"
import type { AsyncData } from "./async-data.ts"
import { createAsyncData } from "./async-data.ts"
import type { CookieJar } from "./cookie.ts"
import type { ErrorStore, HamurError } from "./error.ts"
import type { HamurEvent } from "../server/event.ts"
import type { $Fetch } from "../shared/fetch.ts"
import type { Head } from "./head.ts"
import type { LinkDefaults } from "./link.ts"
import type { AppHooks } from "./hooks.ts"
import type { ConfigShape, HamurAppProvides, HamurPublicRuntimeConfig } from "./registry.ts"
import { siteFromPayload, type SiteConfig } from "../shared/site.ts"
import type { State } from "./state.ts"
import { createAppBase, withRuntimeConfig } from "./app-context.ts"

export { normalizeRuntimeApp, runtimeConfigOf } from "./app-context.ts"

/** The public config an app sees on both sides: `runtimeConfig.public`. */
export interface AppConfigs {
  public: Record<string, unknown>
  /** `app.baseURL` and `app.buildAssetsDir` as the config normalises them; set by the handler and the client, never in the payload. */
  runtimeApp?: RuntimeApp
  /** Config `app.asyncData.pendingWhenIdle`; set by the handler and the client, never in the payload. */
  pendingWhenIdle?: boolean
  /** Config `app.routeAnnouncer`; set by the handler and the client, never in the payload. */
  routeAnnouncer?: false | { politeness?: "polite" | "assertive" | "off" }
  /** Config `app.link`; set by the handler and the client, never in the payload. */
  link?: LinkDefaults
  /** `site` as the server resolved it; the payload carries it as `config.site`. */
  site?: Record<string, unknown>
}

export interface RuntimeApp {
  baseURL: string
  buildAssetsDir: string
}

/** What `useRuntimeConfig()` of an adapter returns, on the server and in the browser. */
export interface ClientRuntimeConfig {
  public: ConfigShape<HamurPublicRuntimeConfig>
  app: RuntimeApp
}

const siteConfigs = new WeakMap<AppContext, SiteConfig>()

/** What `useSiteConfig()` of every adapter returns, built once per app context from the payload's `config.site`. */
export function siteConfigOf(app: AppContext): SiteConfig {
  let site = siteConfigs.get(app)
  if (!site) {
    site = siteFromPayload(app.config.site)
    siteConfigs.set(app, site)
  }
  return site
}

/** The app context: one per request on the server, one per page load on the client. */
export interface AppContextBase {
  state: State
  /** Keyed component data: `useAsyncData` and `useFetch` of the adapters build on it. */
  asyncData: AsyncData
  hooks: Hooks<AppHooks>
  config: AppConfigs
  head: Head
  /** The request's cookies on the server, `document.cookie` on the client (`useCookie`). */
  cookies?: CookieJar
  /** The request's event on the server; never on the client, never in the payload. */
  event?: HamurEvent
  /** On the server, `$fetch` bound to the request: in-process calls forward its `cookie` and `authorization`. */
  fetch?: $Fetch
  /** The client's error store; on the server, set only while an island error page renders. */
  error?: ErrorStore
  /** On the server, what a render error becomes before a component or the payload shows it; absent on the client. */
  maskError?: (error: unknown) => HamurError
  /** Set by the adapter before the first render: Vue's `App`, `null` in the other adapters. */
  adapter?: unknown
  /** A module's own entries under its name; the server sends them as `payload.modules`, the client restores them before its plugins run. */
  modulePayload: Record<string, unknown>
  /** The client's server HTML of each server-only component by `uid`, one entry per element in document order, read at `start` and taken by the wrappers. */
  serverHTML?: Map<string, string[]>
}

/** The app context plus the plugins' `provide` values, typed by `.hamur/types/plugins.d.ts`. */
export type AppContext = AppContextBase & HamurAppProvides

export interface CreateAppContextOptions {
  state: State
  asyncData?: AsyncData
  config: AppConfigs
  head: Head
  cookies?: CookieJar
  fetch?: $Fetch
  event?: HamurEvent
  modulePayload?: Record<string, unknown>
}

export function createAppContext({
  asyncData = createAsyncData(),
  head,
  ...base
}: CreateAppContextOptions): AppContext {
  const app = createAppBase(base)
  app.asyncData = withRuntimeConfig(asyncData, app)
  app.head = head
  return app
}

/** The error a server render may show: `app.maskError(error)` on the server, the error itself on the client. */
export function publicError(app: AppContext, error: unknown): unknown {
  return app.maskError ? app.maskError(error) : error
}
