import type { Ref } from '@hamur/ui-core'

/** What `inputRef`-style inputs accept: a `{ current }` object or a callback. */
export type RefInput<T> = Ref<T | null> | ((value: T | null) => void) | null | undefined

/** Wraps a ref input in one call shape. `toRef(() => element)` makes a read-only `{ current }`. */
export function toRef<T>(input: (() => T | null) | RefInput<T>): any {
  if (typeof input === 'function' && input.length === 0) {
    return {
      get current() {
        return (input as () => T | null)()
      },
    }
  }
  if (typeof input === 'function') {
    return { set: input }
  }
  if (input && typeof input === 'object') {
    return { set: (value: T | null) => (input.current = value) }
  }
  return undefined
}

/** Made on first call: a control linked to another instance must not read it before that one's inputs are bound. */
export const lazy = <T>(make: () => T) => {
  let made: T | undefined
  return () => (made ??= make())
}
