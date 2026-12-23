/** Code that loads later and can be asked for again: React's `lazy` keeps a failure for good. */
import { createElement, lazy, type ComponentType } from 'react'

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
export function later<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
): ComponentType<P> {
  const make = () => lazy(() => tried(load, () => (Part = make()))) as unknown as ComponentType<P>
  let Part = make()
  return function Later(props: P) {
    return createElement(Part, props)
  }
}
