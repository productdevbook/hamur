import { createElement, type ComponentType } from "preact"
import { useEffect, useState } from "preact/hooks"

interface Shown {
  component: ComponentType<Record<string, unknown>> | undefined
  props: Record<string, unknown>
}

let shown: Shown = { component: undefined, props: {} }
const listeners = new Set<(next: Shown) => void>()

function change(next: Shown): void {
  shown = next
  for (const listener of listeners) listener(next)
}

export default function HamurTestMount() {
  const [current, setCurrent] = useState(shown)
  useEffect(() => {
    const listener = (next: Shown) => setCurrent(next)
    listeners.add(listener)
    setCurrent(shown)
    return () => void listeners.delete(listener)
  }, [])
  return current.component ? createElement(current.component, current.props) : null
}

export function show(component: unknown, props: Record<string, unknown>): void {
  change({ component: component as Shown["component"], props })
}

export function setProps(props: Record<string, unknown>): void {
  change({ ...shown, props: { ...shown.props, ...props } })
}

export function unmount(): void {
  change({ component: undefined, props: {} })
}
