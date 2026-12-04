import { createComponent, createMemo, createStore, untrack, type Component } from "solid-js"
import type { JSX } from "@solidjs/web"

interface Shown {
  component: Component<Record<string, unknown>> | undefined
  props: Record<string, unknown>
}

const [shown, setShown] = createStore<Shown>({ component: undefined, props: {} })

export default function HamurTestMount(): JSX.Element {
  const component = createMemo(() => shown.component)
  return (() => {
    const View = component()
    return View ? untrack(() => createComponent(View, shown.props)) : null
  }) as unknown as JSX.Element
}

export function show(component: unknown, props: Record<string, unknown>): void {
  setShown((draft) => {
    draft.props = props
    draft.component = component as Shown["component"]
  })
}

export function setProps(props: Record<string, unknown>): void {
  setShown((draft) => {
    Object.assign(draft.props, props)
  })
}

export function unmount(): void {
  setShown((draft) => {
    draft.component = undefined
  })
}
