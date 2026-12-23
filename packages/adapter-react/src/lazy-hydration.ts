import {
  Suspense,
  createElement,
  memo,
  use,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react"
import { LazyPartContext, NeverHydratedContext } from "./contexts.ts"
import { HYDRATE_ELEMENT, documentReady, hydrateOnAttribute, replayInteraction, whenTriggered } from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"

type Loaded<P> = Promise<{ default: ComponentType<P> }>

const isServer = typeof window === "undefined"
const pending = new Set<Promise<unknown>>()
/** The files of the documents each store's page waits on. */
const documents = new WeakMap<object, Set<Promise<unknown>>>()

/** Stores whose lazy part suspended on async data this pass, or whose page on a document's files; the server renders again once they settled, since a boundary around them would otherwise stream its fallback. */
export const lazyWaiting = new WeakSet<object>()

/** A part whose module is still loading would suspend and be outlined, so `render` awaits the lazy modules before each pass, with the files of the documents of its own `store`. */
export function lazyModules(store: object | undefined): Promise<unknown> | undefined {
  const waits = [...pending, ...((store && documents.get(store)) ?? [])]
  return waits.length ? Promise.allSettled(waits) : undefined
}

/** Makes the server render the page again once `loading` settled, for a document that suspended on it. */
export function renderAgainAfter(store: object, loading: Promise<unknown>): void {
  if (!isServer) return
  lazyWaiting.add(store)
  let own = documents.get(store)
  if (!own) documents.set(store, (own = new Set()))
  own.add(loading)
  const settled = () => void own.delete(loading)
  loading.then(settled, settled)
}

/** Hydration keeps the server markup in the element; a client render has put nothing there yet. */
const served = (element: Element) => element.firstElementChild !== null || (element.textContent ?? "") !== ""

function Hydrated<P>({ loaded, props, done }: { loaded: Loaded<P>; props: P; done: () => void }): ReactNode {
  const { default: Component } = use(loaded)
  useEffect(done, [done])
  return createElement(Component as ComponentType<object>, props as object)
}

/** React's thenable fields, so a server render that starts after the module loaded reads it in place instead of outlining the boundary. */
function settling<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise)
  promise.then(
    (value) => (Object.assign(promise, { status: "fulfilled", value }), pending.delete(promise)),
    (reason: unknown) => (Object.assign(promise, { status: "rejected", reason }), pending.delete(promise)),
  )
  return promise
}

function sameProps(previous: Record<string, unknown>, next: Record<string, unknown>): boolean {
  const keys = Object.keys(previous)
  return (
    keys.length === Object.keys(next).length &&
    keys.every((key) => key === "onHydrated" || Object.is(previous[key], next[key]))
  )
}

/** Renders the component on the server and, after hydration, keeps its server HTML until `on` fires; after a client navigation it mounts at once. */
export function defineLazyHydrationComponent<P extends object>(
  on: HydrateOn,
  loader: () => Loaded<P>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): ComponentType<P & { onHydrated?: () => void }> {
  const attribute = hydrateOnAttribute(on)
  const server = isServer ? settling(loader()) : undefined
  function LazyHydration({ onHydrated, ...props }: P & { onHydrated?: () => void }): ReactNode {
    const wrapper = useRef<HTMLElement>(null)
    const hydrated = useRef(onHydrated)
    hydrated.current = onHydrated
    const [gate] = useState(() => {
      if (server) return { loaded: server }
      let release!: () => void
      const triggered = new Promise<void>((resolve) => (release = resolve))
      const loaded = triggered.then(loader).then((module) => documentReady()?.then(() => module) ?? module)
      return { loaded, release }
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
    const part = createElement(
      Suspense,
      { fallback: null },
      createElement(Hydrated<P>, { loaded: gate.loaded, props: props as P, done }),
    )
    const inner = createElement(LazyPartContext.Provider, { value: true }, part)
    return createElement(
      HYDRATE_ELEMENT,
      { on: attribute, ref: wrapper },
      on === "never" ? createElement(NeverHydratedContext.Provider, { value: true }, inner) : inner,
    )
  }
  // A dehydrated Suspense boundary that receives new props before the trigger is client-rendered, so a re-render with the same props must not reach it.
  return memo(LazyHydration, sameProps as never) as unknown as ComponentType<P & { onHydrated?: () => void }>
}
