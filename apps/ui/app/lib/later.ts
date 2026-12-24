/** Code that loads later and can be asked for again: React's `lazy` keeps a failure for good. */
import { createElement, lazy, type ComponentProps, type ComponentType } from 'react'

const failed = new Set<() => void>()

/** `load()`; once it fails, `forget` runs before the reader's next try. */
export function tried<T>(load: () => Promise<T>, forget: () => void): Promise<T> {
  return load().catch((error: unknown) => {
    failed.add(forget)
    throw error
  })
}

/** Forgets every load that failed, so that the next render asks for it again. */
export function forgetFailed() {
  for (const forget of failed) forget()
  failed.clear()
}

/** `lazy(load)` that loads again after `forgetFailed()`. */
// oxlint-disable-next-line no-explicit-any -- as React's own `lazy`
export function later<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  const make = () =>
    lazy(() => tried(load, () => (Part = make()))) as ComponentType<ComponentProps<T>>
  let Part = make()
  return function Later(props: ComponentProps<T>) {
    return createElement(Part, props)
  }
}
