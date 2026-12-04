import { createElement, useSyncExternalStore, type ComponentType } from "react"

interface Shown {
  component: ComponentType<Record<string, unknown>> | undefined
  props: Record<string, unknown>
}

let shown: Shown = { component: undefined, props: {} }
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const read = () => shown

function change(next: Shown): void {
  shown = next
  for (const listener of listeners) listener()
}

export default function HamurTestMount() {
  const { component, props } = useSyncExternalStore(subscribe, read, read)
  return component ? createElement(component, props) : null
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
