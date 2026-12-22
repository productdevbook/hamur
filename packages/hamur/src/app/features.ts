import * as slots from "./navigator/slots.ts"
import { loadChunk } from "./chunk.ts"
import type { KeepAliveOption } from "./keepalive-key.ts"
import type { OfflineRetry } from "./offline-retry.ts"
import { isEnabled, isObject, isViewTransitionOption } from "./view-transition-option.ts"

/** The parts of the client runtime a page may never run, each installed by the entry or loaded by the step that asks. */
export interface ClientFeatures {
  fixedParams?: typeof import("./fixed-params.ts")
  pathRules?: typeof import("./path-rules.ts")
  plugins?: Pick<typeof import("./plugin.ts"), "runAppPlugins">
  transitions?: typeof import("./transition.ts")
  viewTransitions?: typeof import("./view-transition.ts")
  keepAlive?: typeof import("./keepalive.ts")
  /** The adapter's module that renders the kept units (`Adapter.keepAliveOutlet`); it travels with `keepAlive` and is handed to `AdapterClientEntry.installKeepAlive`. */
  keepAliveOutlet?: object
  offlineRetry?: OfflineRetry
  routeRules?: Pick<typeof import("../shared/route-rules.ts"), "matchAppRule">
  refresh?: typeof import("./navigator/refresh.ts")
  shallow?: typeof import("./navigator/shallow.ts")
  slots?: typeof slots
  intercepts?: typeof import("./navigator/intercept.ts")
  pendingComponents?: typeof import("./navigator/pending.ts")
  /** Holds the data of the routes' `load`s and fetches what runs them; installed when the route table has one, so an app without one has neither. */
  loaders?: typeof import("./navigator/loaders.ts")
  /** Runs the `load`s and `head`s of the routes; the entry leaves it to the first navigation when no load file exports `head`. */
  loads?: typeof import("./navigator/loads.ts")
  /** Fetches what runs the `reads` of the pages and layouts, and gives a component the value one of them has; installed when one of them has some the browser runs. */
  readsChunk?: typeof import("./navigator/reads-chunk.ts")
  /** Runs the `reads` and holds their values; the entry leaves it to the first navigation, or to the start of a page the server does not render. */
  reads?: typeof import("./navigator/reads.ts")
  /** Takes the markup of a server-only page from its document; without one in the route table nothing calls it. */
  serverHTML?: Pick<typeof import("./server-component.ts"), "fetchServerPage" | "setServerPageHTML">
  /** Says which navigations load a document since an access rule may cover the page; without such a route in the table nothing calls it. */
  documentRoutes?: typeof import("./navigator/document-routes.ts")
  /** The navigator's navigations, repaints and page prefetches, which a page that never leaves loads not at all. */
  navigate?: typeof import("./navigator/engine.ts")
  /** Starts and stops the page scripts (`?script`), loaded when the document or the head lists one. */
  pageScripts?: typeof import("./page-scripts.ts")
}

/** Intercepting routes always render in a slot, so their module already carries the slot operations. */
export function slotsOf(features: ClientFeatures): typeof slots {
  if (import.meta.dev !== false) return slots
  return (
    features.slots ??
    features.intercepts?.slots ?? {
      createSlots: () => ({ slotNames: () => [], outlets: (tree) => tree }),
      loadSlots: () => Promise.resolve([]),
      withOutlets: (tree) => tree,
    }
  )
}

/** The chunks of the features a run-time switch can turn on; the entry imports the same modules statically when the config does. */
export const FEATURE_CHUNKS = {
  transitions: () => import("./transition.ts"),
  viewTransitions: () => import("./view-transition.ts"),
  keepAlive: () => import("./keepalive.ts"),
  refresh: () => import("./navigator/refresh.ts"),
  shallow: () => import("./navigator/shallow.ts"),
  navigate: () => import("./navigator/engine.ts"),
  pageScripts: () => import("./page-scripts.ts"),
} satisfies { [K in keyof ClientFeatures]?: () => Promise<NonNullable<ClientFeatures[K]>> }

const loading = new WeakMap<ClientFeatures, Map<keyof ClientFeatures, Promise<unknown>>>()

/** The installed feature, or the module `load` brings through `loadChunk` (once, then installed in `features`). */
export function featureOf<K extends keyof ClientFeatures>(
  features: ClientFeatures,
  name: K,
  load: () => Promise<ClientFeatures[K]>,
): Promise<NonNullable<ClientFeatures[K]>> {
  const installed = features[name]
  if (installed) return Promise.resolve(installed as NonNullable<ClientFeatures[K]>)
  let pending = loading.get(features)
  if (!pending) loading.set(features, (pending = new Map()))
  const running = pending.get(name)
  if (running) return running as Promise<NonNullable<ClientFeatures[K]>>
  const loaded = (async () => {
    try {
      const module = (await loadChunk(load)) as NonNullable<ClientFeatures[K]>
      features[name] = module
      return module
    } finally {
      pending.delete(name)
    }
  })()
  pending.set(name, loaded)
  return loaded
}

/** The core's keep-alive feature, with the adapter's outlet installed in the adapter first: one load each through `featureOf`, none when the entry imported them. */
export function keepAliveOf(
  features: ClientFeatures,
  adapter: { installKeepAlive?(outlet: object): void },
  loadOutlet: (() => Promise<object>) | undefined,
): NonNullable<ClientFeatures["keepAlive"]> | Promise<NonNullable<ClientFeatures["keepAlive"]>> {
  const feature = features.keepAlive ?? featureOf(features, "keepAlive", FEATURE_CHUNKS.keepAlive)
  const outlet = adapter.installKeepAlive
    ? (features.keepAliveOutlet ?? (loadOutlet && featureOf(features, "keepAliveOutlet", loadOutlet)))
    : undefined
  const install = (loaded: NonNullable<ClientFeatures["keepAlive"]>, module: object | undefined) => {
    if (module) adapter.installKeepAlive!(module)
    return loaded
  }
  if (feature instanceof Promise || outlet instanceof Promise)
    return Promise.all([feature, outlet]).then(([loaded, module]) => install(loaded, module))
  return install(feature, outlet)
}

/** What runs the routes' `load`s, loaded first when the entry did not install it; `undefined` in an app without a `load`. */
export function loadsOf(
  features: ClientFeatures,
): ClientFeatures["loads"] | Promise<NonNullable<ClientFeatures["loads"]>> {
  if (features.loads || !features.loaders) return features.loads
  return featureOf(features, "loads", features.loaders.importLoads)
}

/** What runs the pages' `reads`, loaded first when the entry did not install it; `undefined` in an app without any. */
export function readsOf(
  features: ClientFeatures,
): ClientFeatures["reads"] | Promise<NonNullable<ClientFeatures["reads"]>> {
  if (features.reads || !features.readsChunk) return features.reads
  return featureOf(features, "reads", features.readsChunk.importReads)
}

const named = (value: unknown) => value !== undefined && typeof value !== "boolean"

/** Whether a swap to a page of `meta` may run a class transition; a `meta` value that is not a boolean asks too, so its warning is written. */
export function asksTransition(
  config: { pageTransition?: unknown; layoutTransition?: unknown },
  meta: { pageTransition?: unknown; layoutTransition?: unknown },
): boolean {
  return (
    Boolean(config.pageTransition) ||
    Boolean(config.layoutTransition) ||
    named(meta.pageTransition) ||
    named(meta.layoutTransition)
  )
}

const enabledOf = (value: unknown): unknown =>
  isEnabled(value) ? value : isObject(value) ? (value.enabled ?? true) : undefined

/** Whether a navigation may run a view transition: the call asks for one, else `meta` turns it on, else `app`; a `meta` value of the wrong type asks too, so its warning is written. */
export function asksViewTransition(app: unknown, meta: unknown, call: unknown): boolean {
  if (call === false) return false
  return call !== undefined || !isViewTransitionOption(meta) || Boolean(enabledOf(meta) ?? enabledOf(app))
}

/** Whether a page of `meta` keeps its units: `meta.keepalive`, unset the app's. */
export function asksKeepAlive(meta: { keepalive?: unknown }, option: KeepAliveOption | undefined): boolean {
  return typeof meta.keepalive === "boolean" ? meta.keepalive : option !== undefined && option !== false
}
