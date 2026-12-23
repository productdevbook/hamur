import { createComponent, createMemo, createSignal, onSettled } from "solid-js"
import type { JSX } from "@solidjs/web"
import { ClientOnlyContext } from "../client-component.ts"

export function ClientOnly(props: { children?: JSX.Element; fallback?: JSX.Element }): JSX.Element {
  const [hydrated, setHydrated] = createSignal(false)
  onSettled(() => {
    setHydrated(true)
  })
  return createMemo(() =>
    hydrated()
      ? createComponent(ClientOnlyContext, {
          value: {
            get fallback() {
              return props.fallback ?? null
            },
          },
          get children() {
            return props.children
          },
        })
      : (props.fallback ?? null),
  ) as unknown as JSX.Element
}

export function DevOnly(props: { children?: JSX.Element; fallback?: JSX.Element }): JSX.Element {
  return ((import.meta as { dev?: boolean }).dev === true ? props.children : (props.fallback ?? null)) as JSX.Element
}
