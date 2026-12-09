import type { RefInput } from './refs'

/**
 * Merges refs the way upstream's `useMergedRefs` does: attaching calls each ref (a callback may
 * return a cleanup); the next attach, or a detach, first runs what the previous one left, which
 * is the cleanup a callback returned, else the callback with `null` (an object ref is cleared).
 * `resolve` returns a function that changes whenever one of the refs does.
 */
export class MergedRefs<T> {
  private cleanup: (() => void) | null = null
  private refs: RefInput<T>[] = []
  private callback: ((instance: T | null) => void) | null = null

  resolve(refs: RefInput<T>[]) {
    if (
      this.callback &&
      this.refs.length === refs.length &&
      this.refs.every((ref, index) => ref === refs[index])
    ) {
      return this.callback
    }
    this.refs = refs
    this.callback = (instance) => {
      if (this.cleanup) {
        this.cleanup()
        this.cleanup = null
      }
      if (instance == null) {
        return
      }
      const cleanups: Array<(() => void) | null> = refs.map(() => null)
      refs.forEach((ref, index) => {
        if (typeof ref === 'function') {
          const result = (ref as (value: T | null) => unknown)(instance)
          if (typeof result === 'function') {
            cleanups[index] = result as () => void
          }
        } else if (ref && typeof ref === 'object') {
          ref.current = instance
        }
      })
      this.cleanup = () => {
        refs.forEach((ref, index) => {
          if (typeof ref === 'function') {
            const cleanup = cleanups[index]
            if (cleanup) {
              cleanup()
            } else {
              ref(null)
            }
          } else if (ref && typeof ref === 'object') {
            ref.current = null
          }
        })
      }
    }
    return this.callback
  }
}
