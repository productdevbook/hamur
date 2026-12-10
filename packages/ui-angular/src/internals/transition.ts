import { ApplicationRef, DestroyRef, effect, inject, signal, untracked } from '@angular/core'
import { whenAnimationsFinished } from '@hamur/ui-dom'
import { flushStyles } from '@hamur/ui-dom/popups/timeout'

export type TransitionStatus = 'starting' | 'ending' | undefined

/** Mounts while `getOpen()`, keeping the element until its exit animations finish. */
export function useTransitionStatus(getOpen: () => boolean, getElement: () => HTMLElement | null) {
  const app = inject(ApplicationRef)
  const mounted = signal(false)
  const transitionStatus = signal<TransitionStatus>(undefined)
  let frame = 0
  let controller: AbortController | undefined
  let initialized = false
  let previous = false

  effect(() => {
    const open = getOpen()
    untracked(() => {
      if (!initialized) {
        initialized = true
        previous = open
        mounted.set(open)
        return
      }
      if (open === previous) {
        return
      }
      previous = open
      cancelAnimationFrame(frame)
      controller?.abort()
      if (open) {
        mounted.set(true)
        transitionStatus.set('starting')
        frame = requestAnimationFrame(() => {
          flushStyles(getElement())
          transitionStatus.set(undefined)
        })
        return
      }
      transitionStatus.set('ending')
      const element = getElement()
      const finish = () => {
        mounted.set(false)
        transitionStatus.set(undefined)
      }
      if (element) {
        controller = new AbortController()
        whenAnimationsFinished(
          element,
          () => {
            finish()
            // Render the unmount now, as upstream's `useAnimationsFinished` does with `flushSync`.
            // The callback runs in the frame's animation callbacks; zoneless change detection
            // would render after that frame, and the first `app.tick()` of another part (a
            // positioner's resize observer callback) would then resize observed elements while
            // resize observations are delivered (WebKit's `ResizeObserver loop` error when a
            // Combobox Clear unmounts as its popup grows).
            try {
              app.tick()
            } catch {
              // Already inside a tick: the render that is running picks the change up.
            }
          },
          controller.signal,
        )
      } else {
        finish()
      }
    })
  })

  inject(DestroyRef).onDestroy(() => {
    // No frame was requested on the server, which has no `cancelAnimationFrame`.
    if (frame) {
      cancelAnimationFrame(frame)
    }
    controller?.abort()
  })

  return { mounted, transitionStatus }
}
