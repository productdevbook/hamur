import {
  Suspense,
  createContext,
  createElement,
  lazy,
  useContext,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react"

/** Set by `ClientOnly` around its children; a client-only component below shows its `fallback` while its chunk loads. */
export const ClientOnlyContext = createContext<{ fallback: ReactNode } | null>(null)

const noopSubscribe = () => () => {}

/** The client side of a client-only component: nothing in the hydration render, the file's chunk once mounted. */
export function clientComponent(
  load: () => Promise<{ default: ComponentType<Record<string, unknown>> }>,
): (props: Record<string, unknown>) => ReactNode {
  const Loaded = lazy(load)
  return function ClientComponent(props) {
    const hydrated = useSyncExternalStore(
      noopSubscribe,
      () => true,
      () => false,
    )
    const scope = useContext(ClientOnlyContext)
    if (!hydrated) return null
    return createElement(Suspense, { fallback: scope?.fallback ?? null }, createElement(Loaded, props))
  }
}
