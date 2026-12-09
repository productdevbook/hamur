import { effect, untracked } from '@angular/core'
import type { Injector } from '@angular/core'
import { useRef, useState } from 'react'

/**
 * What `read` returns once the inputs of the parts above are bound, in the first effect pass: read
 * earlier, a creation-only input (`defaultValue`) would take its default instead. `undefined` until
 * then. The effect is made while the host renders, not in an effect of the host, which the server
 * never runs: the host renders again from the effect, on the server too.
 */
export function useBound<T>(read: () => T, injector: Injector): T | undefined {
  const [, rerender] = useState(0)
  const value = useRef<T | undefined>(undefined)
  const watching = useRef(false)
  if (!watching.current) {
    watching.current = true
    effect(
      () => {
        const next = read()
        untracked(() => {
          if (!Object.is(next, value.current)) {
            value.current = next
            rerender((count) => count + 1)
          }
        })
      },
      { injector },
    )
  }
  return value.current
}
