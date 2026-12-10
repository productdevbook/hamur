import { createEffect } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { compositions } from './compositions'

/**
 * The root both sides render (the server copy of this module on the server, the client copy when
 * hydrating), so their owner trees and hydration keys are the same. Its effect is the first one the
 * tree creates: Solid runs effect applies in creation order, after the render and its render
 * effects, so `onHydrated` runs when the hydration has adopted the markup and before any part's own
 * effect (upstream's layout effects) has changed it. The server runs no effect.
 */
export function CompositionRoot(props: {
  name: string
  open: boolean
  onHydrated?: () => void
}): JSX.Element {
  createEffect(
    () => undefined,
    () => {
      props.onHydrated?.()
    },
  )
  return compositions[props.name].render({ open: props.open })
}
