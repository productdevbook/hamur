import { createEffect, createMemo, createSignal } from 'solid-js'
import { canAwaitAnimations, whenAnimationsFinished } from '@hamur/ui-dom'
import { flushStyles } from '@hamur/ui-dom/popups/timeout'

export type TransitionStatus = 'starting' | 'ending' | undefined

/** An asynchronous step of the transition, or a `setMounted` call; a new object each time. */
interface TransitionEvent {
  kind: 'entered' | 'exited' | 'mounted' | 'unmounted'
}

interface TransitionRecord {
  open: boolean
  mounted: boolean
  status: TransitionStatus
  event: TransitionEvent | null
}

/**
 * Mounts while `open`, keeping the element until its exit animations finish.
 *
 * `mounted` and `transitionStatus` are derived in one memo from `open` and the last asynchronous
 * step (the enter frame, the exit animations), as upstream sets them during render: they change in
 * the same flush as `open`. The effect only schedules those steps. An exit with nothing to wait for
 * (no element, no Web Animations API, animations disabled) finishes in the same flush.
 */
export function useTransitionStatus(open: () => boolean, getElement: () => HTMLElement | null) {
  const [event, setEvent] = createSignal<TransitionEvent | null>(null)

  const record = createMemo<TransitionRecord>(
    (previous) => {
      const isOpen = open()
      const last = event()
      if (previous === undefined) {
        return { open: isOpen, mounted: isOpen, status: undefined, event: last }
      }
      let { mounted, status } = previous
      if (last !== null && last !== previous.event) {
        if (last.kind === 'entered') {
          if (isOpen && status === 'starting') {
            status = undefined
          }
        } else if (last.kind === 'exited') {
          if (!isOpen && status === 'ending') {
            mounted = false
            status = undefined
          }
        } else {
          mounted = last.kind === 'mounted'
          if (!mounted) {
            status = undefined
          }
        }
      }
      if (isOpen !== previous.open) {
        if (isOpen) {
          // Already mounted with nothing running (an image painted before hydration): no enter
          // animation, as upstream starts one only when `open && !mounted`.
          if (!(mounted && status === undefined)) {
            mounted = true
            status = 'starting'
          }
        } else if (mounted) {
          status = 'ending'
        }
      }
      if (!isOpen && status === 'ending' && !canAwaitAnimations(getElement())) {
        mounted = false
        status = undefined
      }
      return { open: isOpen, mounted, status, event: last }
    },
    {
      equals: (a, b) =>
        a.open === b.open &&
        a.mounted === b.mounted &&
        a.status === b.status &&
        a.event === b.event,
    },
  )

  createEffect(
    () => record().status,
    (status) => {
      if (status === 'starting') {
        const frame = requestAnimationFrame(() => {
          flushStyles(getElement())
          setEvent({ kind: 'entered' })
        })
        return () => cancelAnimationFrame(frame)
      }
      const element = getElement()
      if (status !== 'ending' || !element) {
        return undefined
      }
      const controller = new AbortController()
      whenAnimationsFinished(element, () => setEvent({ kind: 'exited' }), controller.signal)
      return () => controller.abort()
    },
  )

  return {
    mounted: () => record().mounted,
    /** Marks the element mounted (or not) without a transition. */
    setMounted: (next: boolean) => setEvent({ kind: next ? 'mounted' : 'unmounted' }),
    transitionStatus: () => record().status,
  }
}

/** `data-starting-style` / `data-ending-style` for a state that carries a `transitionStatus`. */
export const transitionStatusMapping = {
  transitionStatus(value: TransitionStatus | 'idle'): Record<string, string> | null {
    if (value === 'starting') {
      return { 'data-starting-style': '' }
    }
    return value === 'ending' ? { 'data-ending-style': '' } : null
  },
}
