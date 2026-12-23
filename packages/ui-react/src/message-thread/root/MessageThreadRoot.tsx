'use client'
import type * as React from 'react'
import type {
  ChangeEventDetails,
  MessageThreadAnnounce,
  MessageThreadInitialPosition,
  MessageThreadLabels,
} from '@hamur/ui-core'
import { messageThreadPrimitive, messageThreadTags } from '@hamur/ui-dom/message-thread'
import type { MessageThreadActions } from '@hamur/ui-dom/message-thread'
import { createParts, instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const messageThreadParts = createParts(messageThreadPrimitive, messageThreadTags)

/** The Root's instance; a part outside a Root throws. */
export const useMessageThreadInstance = () =>
  useRootInstance(instanceContext(messageThreadPrimitive), 'MessageThread')

const dateKey = (
  state: { now: number | null },
  options: { locale?: string | undefined; timeZone?: string | undefined },
) => `${state.now} ${options.locale} ${options.timeZone}`

/** The Root's instance, for a part whose text is a date or a time: it renders again with them. */
export function useMessageThreadDates() {
  const instance = useMessageThreadInstance()
  useSelect(instance, dateKey)
  return instance
}

/**
 * Groups the parts of a conversation: messages that are added at the end, by the reader and by
 * others.
 * Renders a `<div>` element.
 */
export const MessageThreadRoot =
  messageThreadParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface MessageThreadRootState {
  /**
   * Whether the thread stays at its end.
   */
  following: boolean
  /**
   * The number of messages that arrived since the end was released.
   */
  unread: number
}

export type MessageThreadRootFollowingChangeEventReason =
  | 'scroll'
  | 'trigger-press'
  | 'imperative-action'
  | 'initial'

export type MessageThreadRootFollowingChangeEventDetails =
  ChangeEventDetails<MessageThreadRootFollowingChangeEventReason>

export type MessageThreadRootActions = MessageThreadActions

export type MessageThreadRootAnnounce = MessageThreadAnnounce

export type MessageThreadRootInitialPosition = MessageThreadInitialPosition

export type MessageThreadRootLabels = MessageThreadLabels

export interface MessageThreadRootProps extends BaseUIComponentProps<
  'div',
  MessageThreadRootState
> {
  /**
   * Whether the thread stays at its end as messages are added. Scrolling away from the end releases
   * it; returning to the end follows again.
   */
  following?: boolean | undefined
  /**
   * Whether the thread stays at its end when the component is initially rendered.
   * @default true
   */
  defaultFollowing?: boolean | undefined
  /**
   * Event handler called when the thread follows its end or is released from it.
   */
  onFollowingChange?:
    | ((following: boolean, eventDetails: MessageThreadRoot.FollowingChangeEventDetails) => void)
    | undefined
  /**
   * How close to the end counts as at the end, in px.
   * @default 16
   */
  endThreshold?: number | undefined
  /**
   * What screen readers hear of new messages: their author and `text`, only their `count`, or
   * nothing (`off`).
   * @default 'text'
   */
  announce?: MessageThreadAnnounce | undefined
  /**
   * How long new messages are collected before they are announced together, and how long a message
   * is `pending` before its wait is announced, in milliseconds.
   * @default 1000
   */
  announceDelay?: number | undefined
  /**
   * The most messages announced by their text at once; above it their number is announced.
   * @default 3
   */
  announceLimit?: number | undefined
  /**
   * Where the thread opens: at its UnreadMarker (`unread`), with the end released, or at its
   * `end`. Without an UnreadMarker, or with all that follows it in view, it opens at the end.
   * @default 'unread'
   */
  initialPosition?: MessageThreadInitialPosition | undefined
  /**
   * Whether a new message of the reader's own brings the view back to the end.
   * @default true
   */
  followOwn?: boolean | undefined
  /**
   * The locale of the dates and times, the runtime's by default. Pass it with server rendering.
   */
  locale?: string | undefined
  /**
   * The time zone of the dates and times, the runtime's by default. Pass it with server rendering.
   */
  timeZone?: string | undefined
  /**
   * The texts, in English by default. JumpToEnd's: `jumpToEnd`, and `unread` with new messages. The
   * announcements: `message`, `added` for several, `replying`, and `branch`; an empty one is not
   * announced. The parts': `unreadMarker`, `branches`, `previousBranch`, `nextBranch`.
   */
  labels?: Partial<MessageThreadLabels> | undefined
  /**
   * A ref to imperative actions: `scrollToEnd()`, `scrollToMessage(id, { focus })` and
   * `scrollToUnread()`.
   */
  actionsRef?: React.RefObject<MessageThreadRoot.Actions | null> | undefined
}

export namespace MessageThreadRoot {
  export type State = MessageThreadRootState
  export type Props = MessageThreadRootProps
  export type FollowingChangeEventReason = MessageThreadRootFollowingChangeEventReason
  export type FollowingChangeEventDetails = MessageThreadRootFollowingChangeEventDetails
  export type Actions = MessageThreadRootActions
  export type Announce = MessageThreadRootAnnounce
  export type InitialPosition = MessageThreadRootInitialPosition
  export type Labels = MessageThreadRootLabels
}
