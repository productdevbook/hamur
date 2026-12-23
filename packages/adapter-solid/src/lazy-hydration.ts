import {
  createComponent,
  createEffect,
  createMemo,
  createSignal,
  flush,
  isHydrating,
  omit,
  onCleanup,
  untrack,
  useContext,
} from "solid-js"
import type { Component } from "solid-js"
import { enableServerComponentHydration, sharedConfig } from "solid-js/internal"
import { dynamic, isServer } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import {
  HYDRATE_ELEMENT,
  documentReady,
  hydrateOnAttribute,
  markWaiting,
  replayInteraction,
  whenTriggered,
} from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
import { AppContext, NeverHydratedContext } from "./contexts.ts"

type Props = Record<string, any>
type Module<P extends Props> = { default: Component<P> }

const pending = new Set<Promise<unknown>>()
const HydrateElement = dynamic(() => HYDRATE_ELEMENT, { static: true }) as Component<Record<string, unknown>>

type HydrateWindow = (id: 0, fn: () => JSX.Element, scope: { registry: Map<string, object> }) => JSX.Element

/**
 * Renders `fn` against the server nodes under `wrapper` after Solid's own hydration ended, as Solid does for
 * a boundary that resolves late: `sharedConfig.hydrateWindow` claims the nodes of the registry it is given.
 */
function hydrateLate(wrapper: Element, fn: () => JSX.Element): JSX.Element {
  enableServerComponentHydration()
  const registry = new Map<string, object>()
  for (const node of wrapper.querySelectorAll("[_hk]")) {
    const key = node.getAttribute("_hk")!
    if (!registry.has(key)) registry.set(key, node)
  }
  return (sharedConfig as { hydrateWindow: HydrateWindow }).hydrateWindow(0, fn, { registry })
}

/** The server renders synchronously, so `render` awaits the lazy modules still loading before each pass. */
export function lazyModules(): Promise<unknown> | undefined {
  return pending.size ? Promise.allSettled(pending) : undefined
}

/** Renders the component on the server and, after hydration, keeps its server DOM until `on` fires; after a client navigation it mounts at once. */
export function defineLazyHydrationComponent<P extends Props>(
  on: HydrateOn,
  loader: () => Promise<Module<P>>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): Component<P & { onHydrated?: () => void }> {
  const attribute = hydrateOnAttribute(on)
  let resolved: Module<P> | undefined
  let failed: { error: unknown } | undefined
  let loading: Promise<Module<P>> | undefined
  const load = (): Promise<Module<P>> => {
    if (loading) return loading
    const current = (loading = loader().then(
      (loaded) => (resolved = loaded),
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

  return (props) => {
    const rest = omit(props, "onHydrated")
    if (isServer) {
      const state = useContext(AppContext)
      return createComponent(HydrateElement, {
        on: attribute,
        // The part renders under an owner of its own on both sides, the client's memo that shows it once triggered.
        children: createMemo(() => {
          if (failed) throw failed.error
          if (resolved) {
            const part = resolved.default
            if (on !== "never") return createComponent(part, rest as unknown as P)
            return createComponent(NeverHydratedContext, {
              value: true,
              get children() {
                return createComponent(part, rest as unknown as P)
              },
            })
          }
          if (state) markWaiting(state().app.asyncData)
          void load().catch(() => {})
          return ""
        }),
      })
    }
    let wrapper: HTMLElement | undefined
    let served: boolean | undefined
    const [shown, setShown] = createSignal<Module<P> | undefined>(isHydrating() ? undefined : resolved)
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    const loadPart = () => load().then((loaded) => documentReady()?.then(() => loaded) ?? loaded)
    const show = (loaded: Module<P>) => {
      if (controller.signal.aborted) return
      setShown(() => loaded)
      flush()
      props.onHydrated?.()
      if (wrapper) replayInteraction(wrapper)
    }
    // The server creates no effect here: a transparent one takes no hydration key, so the part's keys stay the server's.
    createEffect(
      () => undefined,
      () => {
        if (untrack(shown)) {
          props.onHydrated?.()
          return
        }
        void (
          served && wrapper
            ? whenTriggered(wrapper, on, { ...options, signal: controller.signal }).then(loadPart)
            : loadPart()
        ).then(show)
      },
      { transparent: true },
    )
    // Solid's own `lazy` holds the page's hydration until it loads; the gate keeps the child's server HTML and hydrates it once shown.
    const child = (): JSX.Element => {
      const loaded = shown()
      if (!loaded) {
        served ??= isHydrating()
        return ""
      }
      const render = () => createComponent(loaded.default, rest as unknown as P)
      return served && wrapper && !isHydrating() ? hydrateLate(wrapper, render) : render()
    }
    return createComponent(HydrateElement, {
      on: attribute,
      ref: (element: HTMLElement) => (wrapper = element),
      children: createMemo(child),
    })
  }
}
