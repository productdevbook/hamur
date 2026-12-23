'use client'
import type * as React from 'react'
import { messageThreadUnreadLabel } from '@hamur/ui-dom/message-thread'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMessageThreadInstance } from '../root/MessageThreadRoot'

/**
 * Marks the first unread message, before which it is placed. The thread opens at it.
 * Renders a `<div>` element.
 */
export const MessageThreadUnreadMarker = function MessageThreadUnreadMarker(
  componentProps: MessageThreadUnreadMarker.Props,
) {
  const instance = useMessageThreadInstance()
  const label = useSelect(instance, messageThreadUnreadLabel)
  const children = componentProps.children ?? label
  return usePart(instance, 'unreadMarker', { ...componentProps, children } as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadUnreadMarker.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MessageThreadUnreadMarkerState {}

export interface MessageThreadUnreadMarkerProps extends BaseUIComponentProps<
  'div',
  MessageThreadUnreadMarkerState
> {}

export namespace MessageThreadUnreadMarker {
  export type State = MessageThreadUnreadMarkerState
  export type Props = MessageThreadUnreadMarkerProps
}
