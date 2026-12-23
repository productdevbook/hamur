import type {
  ChangeEventDetails,
  MessageThreadAnnounce,
  MessageThreadInitialPosition,
  MessageThreadLabels,
} from '@hamur/ui-core'
import type { MessageThreadActions } from '@hamur/ui-dom/message-thread'
import type { PartProps } from '../internals/primitive.svelte'

export interface MessageThreadRootState {
  /** Whether the thread stays at its end. */
  following: boolean
  /** The number of messages that arrived since the end was released. */
  unread: number
}

export type MessageThreadRootActions = MessageThreadActions

export type MessageThreadRootFollowingChangeEventReason =
  | 'scroll'
  | 'trigger-press'
  | 'imperative-action'
  | 'initial'

export type MessageThreadRootFollowingChangeEventDetails =
  ChangeEventDetails<MessageThreadRootFollowingChangeEventReason>

export interface MessageThreadRootProps extends PartProps<MessageThreadRootState> {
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
    | ((following: boolean, eventDetails: MessageThreadRootFollowingChangeEventDetails) => void)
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
  actionsRef?: { current: MessageThreadRootActions | null } | undefined
}

export interface MessageThreadViewportState {
  /** Whether the thread stays at its end. */
  following: boolean
  /** Whether the thread is scrolled to its start. */
  atStart: boolean
}

export interface MessageThreadViewportProps extends PartProps<MessageThreadViewportState> {
  /**
   * Whether to render an inline script that scrolls to where the thread opens before the page
   * hydrates, so server-rendered HTML shows the right messages at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export interface MessageThreadContentState {}

export interface MessageThreadContentProps extends PartProps<MessageThreadContentState> {}

export interface MessageThreadMessageState {
  own: boolean
  pending: boolean
  groupStart: boolean
  groupEnd: boolean
}

export interface MessageThreadMessageProps extends PartProps<MessageThreadMessageState> {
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

export interface MessageThreadAuthorState {}

export interface MessageThreadAuthorProps extends PartProps<MessageThreadAuthorState> {}

export interface MessageThreadTimeState {}

export interface MessageThreadTimeProps extends PartProps<MessageThreadTimeState> {
  /**
   * When the message was written.
   */
  date: Date | number
  /**
   * How the time is written.
   */
  format?: Intl.DateTimeFormatOptions | undefined
}

export interface MessageThreadBodyState {}

export interface MessageThreadBodyProps extends PartProps<MessageThreadBodyState> {}

export interface MessageThreadDateSeparatorState {}

export interface MessageThreadDateSeparatorProps extends PartProps<MessageThreadDateSeparatorState> {
  /**
   * A moment of the day the messages below it were written on.
   */
  date: Date | number
  /**
   * How the date is written.
   */
  format?: Intl.DateTimeFormatOptions | undefined
}

export interface MessageThreadUnreadMarkerState {}

export interface MessageThreadUnreadMarkerProps extends PartProps<MessageThreadUnreadMarkerState> {}

export interface MessageThreadBranchesState {
  branch: number
  branchCount: number
}

export type MessageThreadBranchesChangeEventReason = 'previous-press' | 'next-press'

export type MessageThreadBranchesChangeEventDetails =
  ChangeEventDetails<MessageThreadBranchesChangeEventReason>

export interface MessageThreadBranchesProps extends PartProps<MessageThreadBranchesState> {
  /** The branch of the message that is shown, from 0. */
  branch?: number | undefined
  /**
   * The branch that is shown when the component is initially rendered, from 0.
   * @default 0
   */
  defaultBranch?: number | undefined
  /** Event handler called when another branch is asked for. */
  onBranchChange?:
    | ((branch: number, eventDetails: MessageThreadBranchesChangeEventDetails) => void)
    | undefined
  /**
   * How many branches the message has. Nothing is rendered for one.
   * @default 1
   */
  branchCount?: number | undefined
}

export interface MessageThreadBranchPreviousState {
  /** Whether there is no branch further on. */
  disabled: boolean
}

export interface MessageThreadBranchPreviousProps extends PartProps<MessageThreadBranchPreviousState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export type MessageThreadBranchNextState = MessageThreadBranchPreviousState

export interface MessageThreadBranchNextProps extends PartProps<MessageThreadBranchNextState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export type MessageThreadBranchCountState = MessageThreadBranchesState

export interface MessageThreadBranchCountProps extends PartProps<MessageThreadBranchCountState> {}

export type MessageThreadJumpToEndState = MessageThreadRootState

export interface MessageThreadJumpToEndProps extends PartProps<MessageThreadJumpToEndState> {
  /**
   * Whether to keep the button in the DOM, `inert`, while the thread follows its end.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface MessageThreadStatusState {}

export interface MessageThreadStatusProps extends PartProps<MessageThreadStatusState> {}
