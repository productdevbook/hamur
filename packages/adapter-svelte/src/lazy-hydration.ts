import type { Component } from "svelte"
import { documentReady, hydrateOnAttribute, markWaiting } from "hamur/adapter"
import { NEVER_HYDRATED_KEY } from "./contexts.ts"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import LazyHydration from "./LazyHydration.svelte"
import { keptServerHTML } from "./hydrating.ts"

type Props = Record<string, unknown>

export interface Lazy {
  on: HydrateOn
  /** `{ on }` on the server, empty in the browser: Svelte reads an `on` attribute or spread key there as an event handler. */
  attributes: Record<string, string>
  options: Omit<HydrateOnOptions, "signal">
  load(): Promise<Component<Props>>
  /** The component's server HTML, `""` while its module loads on the server and in a client render, a marker while the page hydrates. */
  html(props: Props, context: Map<unknown, unknown>, app: AppContext | undefined): string
}

type RenderChild = (component: Component<Props>, props: Props, context: Map<unknown, unknown>) => string

const isServer = typeof document === "undefined"
const pending = new Set<Promise<unknown>>()
let renderChild: RenderChild | undefined
/** Set by the server entry, so `svelte/server` stays out of the browser build. */
export function setLazyRenderer(render: RenderChild): void {
  renderChild = render
}

/** The server renders synchronously, so `render` awaits the lazy modules still loading before each pass. */
export function lazyModules(): Promise<unknown> | undefined {
  return pending.size ? Promise.allSettled(pending) : undefined
}

/** Renders the component on the server and, after hydration, keeps its server DOM until `on` fires; after a client navigation it mounts at once. */
export function defineLazyHydrationComponent<P extends Props>(
  on: HydrateOn,
  loader: () => Promise<{ default: Component<P> }>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): Component<P & { onHydrated?: () => void }> {
  const attribute = hydrateOnAttribute(on)
  let resolved: Component<Props> | undefined
  let failed: { error: unknown } | undefined
  let loading: Promise<Component<Props>> | undefined
  const load = (): Promise<Component<Props>> => {
    if (loading) return loading
    const current = (loading = loader().then(
      (loaded) => (resolved = loaded.default as Component<Props>),
      (error: unknown) => {
        if (isServer) failed = { error }
        loading = undefined
        throw error
      },
    ))
    if (isServer) {
      pending.add(current)
      void current.then(
        () => pending.delete(current),
        () => pending.delete(current),
      )
    }
    return current
  }
  if (isServer) void load().catch(() => {})
  const lazy: Lazy = {
    on,
    attributes: isServer ? { on: attribute } : {},
    options,
    load: () => load().then((component) => documentReady()?.then(() => component) ?? component),
    html(props, context, app) {
      if (!isServer) return keptServerHTML()
      if (failed) throw failed.error
      if (resolved && renderChild)
        return renderChild(resolved, props, on === "never" ? new Map(context).set(NEVER_HYDRATED_KEY, true) : context)
      if (app?.asyncData) markWaiting(app.asyncData)
      void load().catch(() => {})
      return ""
    },
  }
  const bound = (anchor: unknown, props: object) =>
    (LazyHydration as unknown as (anchor: unknown, props: object) => unknown)(
      anchor,
      new Proxy(props, {
        get: (target, key, receiver) => (key === "lazy" ? lazy : Reflect.get(target, key, receiver)),
      }),
    )
  return bound as never
}
