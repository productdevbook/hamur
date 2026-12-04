import {
  Loading,
  createComponent,
  createContext,
  createMemo,
  createSignal,
  lazy,
  onSettled,
  useContext,
} from "solid-js"
import type { Component } from "solid-js"
import type { JSX } from "@solidjs/web"

/** Set by `ClientOnly` around its children; a client-only component below shows its `fallback` while its chunk loads. */
export const ClientOnlyContext = createContext<{ readonly fallback: JSX.Element } | null>(null)

/** The client side of a client-only component: nothing in the hydration render, the file's chunk once mounted. */
export function clientComponent(
  load: () => Promise<{ default: Component<Record<string, unknown>> }>,
): Component<Record<string, unknown>> {
  const Loaded = lazy(load)
  return (props) => {
    const scope = useContext(ClientOnlyContext)
    const [hydrated, setHydrated] = createSignal(scope !== null)
    onSettled(() => {
      setHydrated(true)
    })
    return createMemo(() => {
      if (!hydrated()) return null
      return createComponent(Loading, {
        get fallback() {
          return scope?.fallback ?? null
        },
        get children() {
          return createComponent(Loaded, props)
        },
      })
    }) as unknown as JSX.Element
  }
}
