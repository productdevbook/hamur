import { createElement } from "preact"
import type { ComponentChildren, ComponentType } from "preact"
import { Suspense } from "preact/compat"
import { useEffect, useRef, useState } from "preact/hooks"
import {
  HYDRATE_ELEMENT,
  documentReady,
  hydrateOnAttribute,
  lazyModule,
  replayInteraction,
  whenTriggered,
} from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
import { renderAgainAfter } from "./island-html.ts"
import { NeverHydratedContext } from "./contexts.ts"

type Module<P> = { default: ComponentType<P> }

interface Loading<P> {
  promise: Promise<void>
  module?: Module<P>
  failed?: { error: unknown }
}

const isServer = typeof window === "undefined"

/** Preact reads an `on` prop as an event listener. Only server markup has the attribute, and hydration keeps it. */
const served = (element: Element) => element.hasAttribute("on")

function track<P>(promise: Promise<Module<P>>): Loading<P> {
  const loading: Loading<P> = { promise: Promise.resolve() }
  loading.promise = promise.then(
    (loaded) => void (loading.module = loaded),
    (error: unknown) => void (loading.failed = { error }),
  )
  return loading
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
  if (isServer) {
    const read = lazyModule(loader)
    return function ServerPart({ onHydrated: _, ...props }: P & { onHydrated?: () => void }) {
      const loaded = read((loading) => {
        if (!renderAgainAfter(loading)) throw loading
      })
      const part = loaded ? createElement(loaded.default as ComponentType<object>, props as object) : null
      const inner = createElement(Suspense, { fallback: null }, part)
      return createElement(
        HYDRATE_ELEMENT,
        { on: attribute },
        on === "never" ? createElement(NeverHydratedContext.Provider, { value: true }, inner) : inner,
      )
    }
  }
  return function LazyHydration({ onHydrated, ...props }: P & { onHydrated?: () => void }): ComponentChildren {
    const wrapper = useRef<HTMLElement>(null)
    const hydrated = useRef(onHydrated)
    hydrated.current = onHydrated
    const [gate] = useState(() => {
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
      if (!element) return
      if (!served(element)) return void gate.release()
      const controller = new AbortController()
      void whenTriggered(element, on, { ...options, signal: controller.signal }).then(gate.release)
      return () => controller.abort()
    }, [gate])
    const inner = createElement(
      Suspense,
      { fallback: null },
      createElement(Hydrated<P>, { loading: gate.loading, props: props as P, done }),
    )
    return createElement(
      HYDRATE_ELEMENT,
      { ref: wrapper },
      on === "never" ? createElement(NeverHydratedContext.Provider, { value: true }, inner) : inner,
    )
  }
}
