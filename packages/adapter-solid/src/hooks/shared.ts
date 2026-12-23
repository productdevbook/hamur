import type { Accessor, Component } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import { dynamic } from "@solidjs/web"

/** The elements the adapter's own components render, each a constant tag. */
export const element = (tag: string) => dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>

export const Anchor = element("a")

export const Div = element("div")

/** The value of an outside store, read again at the first settle and kept current until the owner is disposed. */
export function external<T>(get: () => T, subscribe: (listener: () => void) => () => void): Accessor<T> {
  const [value, setValue] = createSignal<T>(() => get())
  onSettled(() => {
    setValue(() => get())
    return subscribe(() => setValue(() => get()))
  })
  return value
}
