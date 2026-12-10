'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { presencePrimitive, presenceTags } from '@hamur/ui-dom/presence'
import type { PresenceState as CorePresenceState } from '@hamur/ui-core'
import { usePart, usePrimitive } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'

const subscribe = () => () => {}
const onClient = () => false
const onServer = () => true

/**
 * Renders the app's element while `present` is true, plays its enter animation, and keeps it
 * through its exit animation when `present` turns false.
 * Renders a `<div>` element.
 */
export function Presence(componentProps: Presence.Props) {
  const { present, keepMounted, onPresentChangeComplete, ...elementProps } = componentProps
  // Server markup was painted already: only a client mount enters (row 9).
  const hydrating = React.useSyncExternalStore(subscribe, onClient, onServer)
  const renderer = React.useMemo(() => ({ flushSync: ReactDOM.flushSync, hydrating }), [hydrating])
  const instance = usePrimitive(presencePrimitive, {
    present,
    keepMounted,
    onPresentChangeComplete,
    renderer,
  })
  return usePart(instance, 'presence', elementProps as UsePartProps, presenceTags.presence)
}

export type PresenceState = CorePresenceState

export interface PresenceProps extends BaseUIComponentProps<'div', PresenceState> {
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
