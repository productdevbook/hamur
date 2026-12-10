import {
  DestroyRef,
  Directive,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  untracked,
} from '@angular/core'

/**
 * React's callback ref: called with the element once it is rendered. It may return a cleanup,
 * which runs when the element goes or the callback is replaced; without one, the callback is called
 * again with `null` then (React 19's rule).
 */
export type RefCallback<T> = (element: T | null) => void | (() => void)

/** What `[hamurRef]` takes: a callback ref or a `{ current }` object, as React's `ref` prop. */
export type RefValue<T> = RefCallback<T> | { current: T | null } | null | undefined

/**
 * `<div [hamurRef]="carouselRef">`: hands the element to a callback ref or a `{ current }` object
 * after the element is rendered, in the document with its content, as React attaches `ref` in the
 * commit. It is the way markup that holds no lifecycle hook of its own gives a library its element
 * (the styled Carousel gives Embla its viewport).
 *
 * - The ref is attached after the first render that has the element (Angular's after-render phase,
 *   in the browser only; a server render never calls it), and again whenever the bound ref changes:
 *   the old one is detached first.
 * - Detaching calls the cleanup the callback returned, or the callback with `null` when it returned
 *   none, or sets `current` back to `null`. The element's destruction detaches it.
 * - The callback runs untracked: a signal it reads does not attach it again.
 */
@Directive({ selector: '[hamurRef]', exportAs: 'hamurRef' })
export class Ref<T extends Element = HTMLElement> {
  readonly hamurRef = input<RefValue<T>>()

  constructor() {
    const element = inject<ElementRef<T>>(ElementRef).nativeElement
    let attached: RefValue<T> = undefined
    let detach: (() => void) | undefined

    const release = () => {
      const current = detach
      attached = undefined
      detach = undefined
      current?.()
    }

    afterRenderEffect(() => {
      const ref = this.hamurRef()
      if (ref === attached) {
        return
      }
      untracked(() => {
        release()
        attached = ref
        if (typeof ref === 'function') {
          const cleanup = ref(element)
          detach = typeof cleanup === 'function' ? cleanup : () => ref(null)
        } else if (ref) {
          ref.current = element
          detach = () => {
            ref.current = null
          }
        }
      })
    })

    inject(DestroyRef).onDestroy(release)
  }
}
