import { createContext, createElement } from "preact"
import type { ComponentChild, ComponentChildren, ComponentType } from "preact"
import { Suspense, lazy } from "preact/compat"
import { useContext, useEffect, useState } from "preact/hooks"

/** Set by `ClientOnly` around its children; a client-only component below shows its `fallback` while its chunk loads. */
export const ClientOnlyContext = createContext<{ fallback: ComponentChildren } | null>(null)

type Props = Record<string, unknown>

/** The client side of a client-only component: nothing in the hydration render, the file's chunk once mounted. */
export function clientComponent(
  load: () => Promise<{ default: ComponentType<Props> }>,
): (props: Props) => ComponentChild {
  const Loaded = lazy(load) as ComponentType<Props>
  return function ClientComponent(props) {
    const scope = useContext(ClientOnlyContext)
    const [hydrated, setHydrated] = useState(scope !== null)
    useEffect(() => setHydrated(true), [])
    if (!hydrated) return null
    return createElement(Suspense, { fallback: scope?.fallback ?? null }, createElement(Loaded, props))
  }
}
