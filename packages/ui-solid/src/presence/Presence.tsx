import { flush, isHydrating, omit, onSettled } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { presencePrimitive, presenceTags } from '@hamur/ui-dom/presence'
import type { PresenceState as CorePresenceState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart, usePrimitive } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

const KEYS = ['present', 'keepMounted', 'onPresentChangeComplete'] as const

/**
 * Renders the app's element while `present` is true, plays its enter animation, and keeps it
 * through its exit animation when `present` turns false.
 * Renders a `<div>` element.
 */
export function Presence(props: PresenceProps): JSX.Element {
  // Server markup was painted already: only a client mount enters (row 9).
  let hydrating = isServer || isHydrating()
  // The runtime is built when the part binds, in the flush that settles the render.
  onSettled(() => {
    queueMicrotask(() => (hydrating = false))
  })
  const renderer = {
    flushSync: (fn: () => void) => {
      fn()
      flush()
    },
    get hydrating() {
      return hydrating
    },
  }
  const instance = usePrimitive(presencePrimitive, () => ({
    present: props.present,
    keepMounted: props.keepMounted,
    onPresentChangeComplete: props.onPresentChangeComplete,
    renderer,
  }))
  return usePart(instance, 'presence', omit(props, ...KEYS) as UsePartProps, presenceTags.presence)
}

export type PresenceState = CorePresenceState

export interface PresenceProps
  extends
    PartProps<PresenceState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /** Whether the element is shown. When it turns false, the element exits, then leaves. */
  present: boolean
  /**
   * Whether the element stays in the document, hidden, while not present.
   * @default false
   */
  keepMounted?: boolean | undefined
  /** Called once the enter or exit animation of a change of `present` has finished. */
  onPresentChangeComplete?: ((present: boolean) => void) | undefined
}

export namespace Presence {
  export type Props = PresenceProps
  export type State = PresenceState
}
