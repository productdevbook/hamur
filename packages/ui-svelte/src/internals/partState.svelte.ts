import { createSubscriber } from 'svelte/reactivity'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

const same = (a: unknown, b: unknown) => {
  const left = a as Record<string, unknown> | undefined
  const right = b as Record<string, unknown> | undefined
  return (
    left === right ||
    (left !== undefined &&
      right !== undefined &&
      Object.keys(left).length === Object.keys(right).length &&
      Object.keys(left).every((key) => Object.is(left[key], right[key])))
  )
}

/**
 * The state a part of `instance` hands its `render` and `children`, read where it is used: the
 * reader runs again when a field of it changes. A part's children snippet is rendered by a
 * component below it, which has no access to the part itself.
 */
export function usePartState<T>(
  instance: AnyInstance,
  slot: string,
  props: () => Record<string, unknown> = () => ({}),
): { readonly value: T } {
  const subscribe = createSubscriber((update) => {
    let last: unknown
    let first = true
    return instance.watch((tracker) => {
      const next = instance.part(slot as never).evaluate(props(), tracker).state
      if (!first && !same(last, next)) update()
      first = false
      last = next
    })
  })
  return {
    get value() {
      subscribe()
      return instance.part(slot as never).evaluate(props(), undefined).state as T
    },
  }
}
