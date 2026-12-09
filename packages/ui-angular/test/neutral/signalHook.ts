import { effect, untracked } from '@angular/core'
import type { Injector, Signal } from '@angular/core'
import { useEffect, useRef, useState } from 'react'

/**
 * The value of a signal in a function component of a test file: the component renders again when
 * the signal changes (React's context and external stores do that for their consumers).
 */
export function useSignalValue<T>(signal: Signal<T>, injector: Injector): T {
  const value = signal()
  const rendered = useRef(value)
  rendered.current = value
  const [, rerender] = useState(0)
  useEffect(() => {
    const watcher = effect(
      () => {
        const next = signal()
        untracked(() => {
          if (!Object.is(next, rendered.current)) {
            rerender((count) => count + 1)
          }
        })
      },
      { injector },
    )
    return () => watcher.destroy()
  }, [signal, injector])
  return value
}
