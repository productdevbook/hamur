'use client'
import type * as React from 'react'
import { messageThreadJumpLabel } from '@hamur/ui-dom/message-thread'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useMessageThreadInstance } from '../root/MessageThreadRoot'

/**
 * Scrolls to the end, follows it again and moves focus to the Viewport. Rendered only while the
 * end is not followed; without children it says how many messages are new.
 * Renders a `<button>` element.
 */
export const MessageThreadJumpToEnd = function MessageThreadJumpToEnd(
  componentProps: MessageThreadJumpToEnd.Props,
) {
  const instance = useMessageThreadInstance()
  const label = useSelect(instance, messageThreadJumpLabel)
  const children = componentProps.children ?? label
  return usePart(instance, 'jumpToEnd', { ...componentProps, children } as UsePartProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadJumpToEnd.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface MessageThreadJumpToEndState {
  /**
   * Whether the thread stays at its end.
   */
  following: boolean
  /**
   * The number of messages that arrived since the end was released.
   */
  unread: number
}

export interface MessageThreadJumpToEndProps
  extends NativeButtonProps, BaseUIComponentProps<'button', MessageThreadJumpToEndState> {
  /**
   * Whether to keep the button in the DOM, `inert`, while the thread follows its end.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace MessageThreadJumpToEnd {
  export type State = MessageThreadJumpToEndState
  export type Props = MessageThreadJumpToEndProps
}
