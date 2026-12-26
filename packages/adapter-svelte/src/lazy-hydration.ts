import type { Component } from "svelte"
import { documentReady, hydrateOnAttribute, lazyModule } from "hamur/adapter"
import { NEVER_HYDRATED_KEY, PENDING_ISLANDS_KEY } from "./contexts.ts"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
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
  html(props: Props, context: Map<unknown, unknown>): string
}

type RenderChild = (component: Component<Props>, props: Props, context: Map<unknown, unknown>) => string

const isServer = typeof document === "undefined"
let renderChild: RenderChild | undefined
/** Set by the server entry, so `svelte/server` stays out of the browser build. */
export function setLazyRenderer(render: RenderChild): void {
  renderChild = render
}

/** Renders the component on the server and, after hydration, keeps its server DOM until `on` fires; after a client navigation it mounts at once. */
export function defineLazyHydrationComponent<P extends Props>(
  on: HydrateOn,
  loader: () => Promise<{ default: Component<P> }>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): Component<P & { onHydrated?: () => void }> {
  const attribute = hydrateOnAttribute(on)
  const read = lazyModule(async () => (await loader()).default as Component<Props>)
  let loading: Promise<Component<Props>> | undefined
  const load = () =>
    (loading ??= loader().then(
      (loaded) => loaded.default as Component<Props>,
      (error: unknown) => {
        loading = undefined
        throw error
      },
    ))
  const lazy: Lazy = {
    on,
    attributes: isServer ? { on: attribute } : {},
    options,
    load: () => load().then((component) => documentReady()?.then(() => component) ?? component),
    html(props, context) {
      if (!isServer) return keptServerHTML()
      const pending = context.get(PENDING_ISLANDS_KEY) as Promise<void>[] | undefined
      const resolved = read((loading) => pending?.push(loading))
      if (resolved && renderChild)
        return renderChild(resolved, props, on === "never" ? new Map(context).set(NEVER_HYDRATED_KEY, true) : context)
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
