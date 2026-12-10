import { afterAnimations } from '@hamur/ui-dom/popups/animations'
import { useEffectOn } from './internals'
import type { Getter } from './internals'

/**
 * Returns a function that runs a callback once the element's animations finish, waiting for
 * `[data-starting-style]` to be removed first when asked to.
 */
export function useAnimationsFinished(
  getElement: Getter<HTMLElement | null | undefined>,
  waitForStartingStyleRemoved = false,
) {
  return (fnToExecute: () => void, signal: AbortSignal | null = null) => {
    const element = getElement()
    if (element == null) {
      return
    }
    afterAnimations(
      element,
      waitForStartingStyleRemoved,
      fnToExecute,
      signal ?? new AbortController().signal,
    )
  }
}

/** Runs `onComplete` once animations end, restarting when `open` or `restartKey` change. */
export function useOpenChangeComplete(options: {
  enabled?: Getter<boolean> | undefined
  open: Getter<boolean>
  element: { current: HTMLElement | null }
  restartKey?: Getter<unknown> | undefined
  onComplete: () => void
}) {
  const { enabled, open, element, restartKey, onComplete } = options
  useEffectOn(
    () => [enabled?.() ?? true, open(), restartKey?.()],
    () => {
      const current = element.current
      if (!(enabled?.() ?? true) || !current) {
        return undefined
      }
      const controller = new AbortController()
      afterAnimations(current, open(), onComplete, controller.signal)
      return () => controller.abort()
    },
  )
}
