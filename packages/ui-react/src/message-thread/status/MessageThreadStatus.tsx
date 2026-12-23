'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { messageThreadParts } from '../root/MessageThreadRoot'

/**
 * The visually hidden live region new messages are announced in. Place it last in the Root.
 * Renders a `<div>` element.
 */
export const MessageThreadStatus =
  messageThreadParts.Status as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface MessageThreadStatusState {}

export interface MessageThreadStatusProps extends Omit<
  BaseUIComponentProps<'div', MessageThreadStatus.State>,
  'children'
> {}

export namespace MessageThreadStatus {
  export type State = MessageThreadStatusState
  export type Props = MessageThreadStatusProps
}
