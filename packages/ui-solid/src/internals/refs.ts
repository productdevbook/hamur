export type RefCallback<T> = (element: T | null) => void
export type RefObject<T> = { current: T | null }
export type RefInput<T> = RefCallback<T> | RefObject<T> | undefined | null | readonly RefInput<T>[]

/** Calls every ref of a (possibly nested) ref array, callbacks and `{ current }` objects alike. */
export function applyRefs<T>(ref: RefInput<T>, element: T | null): void {
  if (!ref) {
    return
  }
  if (Array.isArray(ref)) {
    for (const item of ref as readonly RefInput<T>[]) {
      applyRefs(item, element)
    }
  } else if (typeof ref === 'function') {
    ref(element)
  } else {
    ;(ref as RefObject<T>).current = element
  }
}

/** One callback for several refs, as Solid takes `ref={[a, b]}` but a render function wants one. */
export function composeRefs<T>(...refs: RefInput<T>[]): RefCallback<T> {
  return (element) => applyRefs(refs, element)
}
