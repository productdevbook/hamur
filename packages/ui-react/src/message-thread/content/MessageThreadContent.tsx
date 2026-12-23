'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { messageThreadParts } from '../root/MessageThreadRoot'

/**
 * The box that holds the messages and grows with them.
 * Renders a `<div>` element.
 */
export const MessageThreadContent =
  messageThreadParts.Content as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface MessageThreadContentState {}

export interface MessageThreadContentProps extends BaseUIComponentProps<
  'div',
  MessageThreadContent.State
> {}

export namespace MessageThreadContent {
  export type State = MessageThreadContentState
  export type Props = MessageThreadContentProps
}
