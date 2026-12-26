import {
  Suspense,
  createElement,
  memo,
  use,
  useEffect,
  useCallback,
  useContext,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react"
import { AppContextContext, LazyPartContext, NeverHydratedContext } from "./contexts.ts"
import {
  asyncDataOf,
  lazyModule,
  HYDRATE_ELEMENT,
  documentReady,
  hydrateOnAttribute,
  replayInteraction,
  whenTriggered,
} from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"

type Loaded<P> = Promise<{ default: ComponentType<P> }>

const isServer = typeof window === "undefined"
/** The modules each store's page waits on. */
const modules = new WeakMap<object, Set<Promise<unknown>>>()

/** A page that suspended on a lazy module, its data or a document's files renders again to avoid streaming a fallback. */
export const lazyWaiting = new WeakSet<object>()

/** The imports this page is waiting for before its next pass. */
export function lazyModules(store: object | undefined): Promise<unknown> | undefined {
  const waits = store && modules.get(store)
  return waits?.size ? Promise.allSettled(waits) : undefined
}

/** Makes the server render this page again once `loading` settles. */
export function renderAgainAfter(store: object, loading: Promise<unknown>): void {
  if (!isServer) return
  lazyWaiting.add(store)
  let own = modules.get(store)
  if (!own) modules.set(store, (own = new Set()))
  own.add(loading)
  const settled = () => void own.delete(loading)
  loading.then(settled, settled)
}

/** Even an empty server render has Suspense markers. A fresh client mount has no children yet. */
const served = (element: Element) => element.hasChildNodes()

function Hydrated<P>({ loaded, props, done }: { loaded: Loaded<P>; props: P; done: () => void }): ReactNode {
  const { default: Component } = use(loaded)
  useEffect(done, [done])
  return createElement(Component as ComponentType<object>, props as object)
}

/** Renders the component on the server and, after hydration, keeps its server HTML until `on` fires; after a client navigation it mounts at once. */
export function defineLazyHydrationComponent<P extends object>(
  on: HydrateOn,
  loader: () => Loaded<P>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): ComponentType<P & { onHydrated?: () => void }> {
  const attribute = hydrateOnAttribute(on)
  const read = lazyModule(loader)
  function ServerPart({ props }: { props: P }): ReactNode {
    const app = useContext(AppContextContext)
    const loaded = read((loading) => {
      if (app?.asyncData) renderAgainAfter(asyncDataOf(app), loading)
      throw loading
    })
    return createElement(loaded!.default as ComponentType<object>, props as object)
  }
  function LazyHydration({ onHydrated, ...props }: P & { onHydrated?: () => void }): ReactNode {
    const wrapper = useRef<HTMLElement>(null)
    const [gate] = useState(() => {
      if (isServer) return undefined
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
        onHydrated?.()
        if (wrapper.current) replayInteraction(wrapper.current)
      }
    })
    useEffect(() => {
      const element = wrapper.current
      if (!gate || !element) return
      if (!served(element)) return void gate.release()
      const controller = new AbortController()
      void whenTriggered(element, on, { ...options, signal: controller.signal }).then(gate.release)
      return () => controller.abort()
    }, [gate])
    const part = createElement(
      Suspense,
      { fallback: null },
      gate
        ? createElement(Hydrated<P>, { loaded: gate.loaded, props: props as P, done })
        : createElement(ServerPart, { props: props as P }),
    )
    const inner = createElement(LazyPartContext.Provider, { value: true }, part)
    return createElement(
      HYDRATE_ELEMENT,
      { on: attribute, ref: wrapper },
      on === "never" ? createElement(NeverHydratedContext.Provider, { value: true }, inner) : inner,
    )
  }
  // A dehydrated Suspense boundary that receives new props before the trigger is client-rendered, so a re-render with the same props must not reach it.
  const Part = memo(LazyHydration)
  return function Lazy(props: P & { onHydrated?: () => void }) {
    const hydrated = useRef(props.onHydrated)
    hydrated.current = props.onHydrated
    const done = useCallback(() => hydrated.current?.(), [])
    return createElement(Part as unknown as ComponentType<object>, { ...props, onHydrated: done } as object)
  }
}
