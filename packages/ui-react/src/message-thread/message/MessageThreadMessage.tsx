'use client'
import type * as React from 'react'
import {
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  messageThreadTime,
} from '@hamur/ui-dom/message-thread'
import { createParts, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMessageThreadDates, useMessageThreadInstance } from '../root/MessageThreadRoot'

export const messageThreadMessageParts = createParts(
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
)
const MessageRoot = messageThreadMessageParts.Root as React.FC<
  MessageThreadMessage.Props & { root: unknown }
>

/** The Message's instance; a part outside a Message throws. */
export const useMessageThreadMessageInstance = () =>
  useRootInstance(instanceContext(messageThreadMessagePrimitive), 'MessageThreadMessage')

/**
 * One message, named by its Author and Time. The arrow keys, Home and End move between the
 * messages while one has focus.
 * Renders an `<article>` element.
 */
export const MessageThreadMessage = function MessageThreadMessage(
  componentProps: MessageThreadMessage.Props,
) {
  const root = useMessageThreadInstance()
  return <MessageRoot {...componentProps} root={root} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadMessage.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface MessageThreadMessageState {
  /**
   * Whether the reader wrote the message.
   */
  own: boolean
  /**
   * Whether the message is still being written.
   */
  pending: boolean
  /**
   * Whether it is the first of its author's messages in a row.
   */
  groupStart: boolean
  /**
   * Whether it is the last of its author's messages in a row.
   */
  groupEnd: boolean
}

export interface MessageThreadMessageProps extends BaseUIComponentProps<
  'article',
  MessageThreadMessageState
> {
  /**
   * What names the message to `scrollToMessage`. It is unique in the thread.
   */
  messageId: string
  /**
   * Whether the reader wrote it. It brings the view back to the end when it is added.
   * @default false
   */
  own?: boolean | undefined
  /**
   * Whether the message is still being written. It is announced once, when this turns `false`.
   * @default false
   */
  pending?: boolean | undefined
  /**
   * Whether the message is announced. By default all but the reader's `own` are.
   */
  announce?: boolean | undefined
  /**
   * Whether it is the first of its author's messages in a row. The Author of one that is not is
   * hidden from sight and still names the message.
   * @default true
   */
  groupStart?: boolean | undefined
  /**
   * Whether it is the last of its author's messages in a row.
   * @default true
   */
  groupEnd?: boolean | undefined
}

export namespace MessageThreadMessage {
  export type State = MessageThreadMessageState
  export type Props = MessageThreadMessageProps
}

/**
 * Who wrote the message. It names the message, and is hidden from sight only in one that
 * continues a group.
 * Renders a `<span>` element.
 */
export const MessageThreadAuthor =
  messageThreadMessageParts.Author as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadAuthor.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export interface MessageThreadAuthorState {}

export interface MessageThreadAuthorProps extends BaseUIComponentProps<
  'span',
  MessageThreadAuthorState
> {}

export namespace MessageThreadAuthor {
  export type State = MessageThreadAuthorState
  export type Props = MessageThreadAuthorProps
}

/**
 * When the message was written. It names the message with its Author; without children it writes
 * the `date`.
 * Renders a `<time>` element.
 */
export const MessageThreadTime = function MessageThreadTime(
  componentProps: MessageThreadTime.Props,
) {
  const root = useMessageThreadDates()
  const instance = useMessageThreadMessageInstance()
  const children =
    componentProps.children ?? messageThreadTime(root.state, root.options, componentProps).text
  return usePart(instance, 'time', { ...componentProps, children } as UsePartProps, 'time')
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadTime.Props, 'ref'> & React.RefAttributes<HTMLTimeElement>
>

export interface MessageThreadTimeState {}

export interface MessageThreadTimeProps extends BaseUIComponentProps<
  'time',
  MessageThreadTimeState
> {
  /**
   * When the message was written.
   */
  date: Date | number
  /**
   * How the time is written: the hour and the minute by default.
   */
  format?: Intl.DateTimeFormatOptions | undefined
}

export namespace MessageThreadTime {
  export type State = MessageThreadTimeState
  export type Props = MessageThreadTimeProps
}

/**
 * What the message says: the only part of it that is announced. Elements inside it with
 * `data-log-ignore` are left out.
 * Renders a `<div>` element.
 */
export const MessageThreadBody =
  messageThreadMessageParts.Body as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadBody.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface MessageThreadBodyState {}

export interface MessageThreadBodyProps extends BaseUIComponentProps<
  'div',
  MessageThreadBodyState
> {}

export namespace MessageThreadBody {
  export type State = MessageThreadBodyState
  export type Props = MessageThreadBodyProps
}
