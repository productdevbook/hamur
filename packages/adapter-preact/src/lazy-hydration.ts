import { createElement } from "preact"
import type { ComponentChildren, ComponentType } from "preact"
import { Suspense } from "preact/compat"
import { useContext, useEffect, useRef, useState } from "preact/hooks"
import {
  HYDRATE_ELEMENT,
  documentReady,
  hydrateOnAttribute,
  markWaiting,
  replayInteraction,
  whenTriggered,
} from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
import { AppContextContext, NeverHydratedContext } from "./contexts.ts"

type Module<P> = { default: ComponentType<P> }

interface Loading<P> {
  promise: Promise<void>
  module?: Module<P>
  failed?: { error: unknown }
}

const isServer = typeof window === "undefined"

/** Hydration keeps the server markup in the element; a client render has put nothing there yet. */
const served = (element: Element) => element.firstElementChild !== null || (element.textContent ?? "") !== ""
const pending = new Set<Promise<void>>()

function track<P>(promise: Promise<Module<P>>): Loading<P> {
  const loading: Loading<P> = { promise: Promise.resolve() }
  loading.promise = promise.then(
    (loaded) => void (loading.module = loaded),
    (error: unknown) => void (loading.failed = { error }),
  )
  return loading
}

/** The server renders synchronously, so `render` awaits the lazy modules still loading before each pass. */
export function lazyModules(): Promise<unknown> | undefined {
  return pending.size ? Promise.all(pending) : undefined
}

function Hydrated<P>({ loading, props, done }: { loading: Loading<P>; props: P; done: () => void }): ComponentChildren {
  if (loading.failed) throw loading.failed.error
  if (!loading.module) throw loading.promise
  useEffect(done, [])
  return createElement(loading.module.default as ComponentType<object>, props as object)
}

/** Renders the component on the server and, after hydration, keeps its server DOM until `on` fires; after a client navigation it mounts at once. */
export function defineLazyHydrationComponent<P extends object>(
  on: HydrateOn,
  loader: () => Promise<Module<P>>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): ComponentType<P & { onHydrated?: () => void }> {
  const attribute = hydrateOnAttribute(on)
  let server: Loading<P> | undefined
  if (isServer) {
    server = track(loader())
    pending.add(server.promise)
    void server.promise.then(() => pending.delete(server!.promise))
  }
  return function LazyHydration({ onHydrated, ...props }: P & { onHydrated?: () => void }): ComponentChildren {
    const app = useContext(AppContextContext)
    const wrapper = useRef<HTMLElement>(null)
    const hydrated = useRef(onHydrated)
    hydrated.current = onHydrated
    const [gate] = useState(() => {
      if (server) return { loading: server }
      let release!: () => void
      const triggered = new Promise<void>((resolve) => (release = resolve))
      const loaded = triggered.then(loader).then((module) => documentReady()?.then(() => module) ?? module)
      return { loading: track(loaded), release }
    })
    const [done] = useState(() => {
      let called = false
      return () => {
        if (called) return
        called = true
        hydrated.current?.()
        if (wrapper.current) replayInteraction(wrapper.current)
      }
    })
    useEffect(() => {
      const element = wrapper.current
      if (!gate.release || !element) return
      if (!served(element)) return void gate.release()
      const controller = new AbortController()
      void whenTriggered(element, on, { ...options, signal: controller.signal }).then(gate.release)
      return () => controller.abort()
    }, [gate])
    const waiting = isServer && !gate.loading.module && !gate.loading.failed
    if (waiting && app) markWaiting(app.asyncData)
    // Preact reads an `on` prop as an event listener; the attribute is only written by the server, and hydration keeps it.
    const inner = waiting
      ? null
      : createElement(
          Suspense,
          { fallback: null },
          createElement(Hydrated<P>, { loading: gate.loading, props: props as P, done }),
        )
    return createElement(
      HYDRATE_ELEMENT,
      isServer ? { on: attribute } : { ref: wrapper },
      on === "never" ? createElement(NeverHydratedContext.Provider, { value: true }, inner) : inner,
    )
  }
}
