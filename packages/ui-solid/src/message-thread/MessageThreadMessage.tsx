import { createComponent, createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  messageThreadBranchCount,
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  messageThreadPrimitive,
  messageThreadTime,
} from '@hamur/ui-dom/message-thread'
import type { PartProps } from '../internals/Element'
import { createParts, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMessageThreadDates } from './MessageThreadRoot'

const messageParts = createParts(
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  undefined,
  () => {
    const root = useRootInstance(messageThreadPrimitive, 'MessageThread')
    return () => ({ root })
  },
)

const useMessageInstance = () =>
  useRootInstance(messageThreadMessagePrimitive, 'MessageThreadMessage')

const branchesParts = createParts(
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
  undefined,
  () => {
    const message = useMessageInstance()
    return () => ({ message })
  },
)

/** The part with `fallback` as its children while the author gives none. */
function withDefault(props: { children?: unknown }, fallback: () => JSX.Element) {
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return merge(omit(props, 'children'), {
    get children() {
      return children() === undefined ? fallback() : (children() as JSX.Element)
    },
  }) as UsePartProps
}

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

/**
 * One message, named by its Author and Time. The arrow keys, Home and End move between the
 * messages while one has focus.
 * Renders an `<article>` element.
 */
export function MessageThreadMessage(props: MessageThreadMessageProps): JSX.Element {
  return createComponent(messageParts.Root, props as never)
}

export interface MessageThreadMessageProps
  extends
    PartProps<MessageThreadMessageState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function MessageThreadAuthor(props: MessageThreadAuthorProps): JSX.Element {
  return createComponent(messageParts.Author, props as never)
}

export interface MessageThreadAuthorState {}

export interface MessageThreadAuthorProps
  extends
    PartProps<MessageThreadAuthorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MessageThreadAuthor {
  export type State = MessageThreadAuthorState
  export type Props = MessageThreadAuthorProps
}

/**
 * When the message was written. It names the message with its Author; without children it writes
 * the `date`.
 * Renders a `<time>` element.
 */
export function MessageThreadTime(props: MessageThreadTimeProps): JSX.Element {
  const [root, dates] = useMessageThreadDates()
  const text = () => {
    dates()
    return messageThreadTime(root.state, root.options, props).text
  }
  return usePart(useMessageInstance(), 'time', withDefault(props, text), 'time')
}

export interface MessageThreadTimeState {}

export interface MessageThreadTimeProps
  extends
    PartProps<MessageThreadTimeState>,
    Omit<JSX.TimeHTMLAttributes<HTMLTimeElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function MessageThreadBody(props: MessageThreadBodyProps): JSX.Element {
  return createComponent(messageParts.Body, props as never)
}

export interface MessageThreadBodyState {}

export interface MessageThreadBodyProps
  extends
    PartProps<MessageThreadBodyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MessageThreadBody {
  export type State = MessageThreadBodyState
  export type Props = MessageThreadBodyProps
}

export interface MessageThreadBranchesState {
  /**
   * The branch that is shown, from 0.
   */
  branch: number
  /**
   * How many branches the message has.
   */
  branchCount: number
}

export type MessageThreadBranchesChangeEventReason = 'previous-press' | 'next-press'

export type MessageThreadBranchesChangeEventDetails =
  ChangeEventDetails<MessageThreadBranchesChangeEventReason>

/**
 * Groups the controls of a message's alternative replies. Nothing is rendered for one.
 * Renders a `<div>` element.
 */
export function MessageThreadBranches(props: MessageThreadBranchesProps): JSX.Element {
  return createComponent(branchesParts.Root, props as never)
}

export interface MessageThreadBranchesProps
  extends
    PartProps<MessageThreadBranchesState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The branch of the message that is shown, from 0.
   */
  branch?: number | undefined
  /**
   * The branch that is shown when the component is initially rendered, from 0.
   * @default 0
   */
  defaultBranch?: number | undefined
  /**
   * Event handler called when another branch is asked for.
   */
  onBranchChange?:
    | ((branch: number, eventDetails: MessageThreadBranchesChangeEventDetails) => void)
    | undefined
  /**
   * How many branches the message has. Nothing is rendered for one.
   * @default 1
   */
  branchCount?: number | undefined
}

export namespace MessageThreadBranches {
  export type State = MessageThreadBranchesState
  export type Props = MessageThreadBranchesProps
}

/**
 * Shows the branch before.
 * Renders a `<button>` element.
 */
export function MessageThreadBranchPrevious(props: MessageThreadBranchPreviousProps): JSX.Element {
  return createComponent(branchesParts.Previous, props as never)
}

export interface MessageThreadBranchPreviousState {
  /**
   * Whether there is no branch further on.
   */
  disabled: boolean
}

export interface MessageThreadBranchPreviousProps
  extends
    PartProps<MessageThreadBranchPreviousState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace MessageThreadBranchPrevious {
  export type State = MessageThreadBranchPreviousState
  export type Props = MessageThreadBranchPreviousProps
}

/**
 * Shows the branch after.
 * Renders a `<button>` element.
 */
export function MessageThreadBranchNext(props: MessageThreadBranchNextProps): JSX.Element {
  return createComponent(branchesParts.Next, props as never)
}

export interface MessageThreadBranchNextState {
  /**
   * Whether there is no branch further on.
   */
  disabled: boolean
}

export interface MessageThreadBranchNextProps
  extends
    PartProps<MessageThreadBranchNextState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace MessageThreadBranchNext {
  export type State = MessageThreadBranchNextState
  export type Props = MessageThreadBranchNextProps
}

/**
 * The place of the branch shown among all of them; "2 / 3" without children.
 * Renders a `<span>` element.
 */
export function MessageThreadBranchCount(props: MessageThreadBranchCountProps): JSX.Element {
  const instance = useRootInstance(messageThreadBranchesPrimitive, 'MessageThreadBranches')
  const count = useSelect(instance, messageThreadBranchCount)
  return usePart(instance, 'count', withDefault(props, count), 'span')
}

export type MessageThreadBranchCountState = MessageThreadBranchesState

export interface MessageThreadBranchCountProps
  extends
    PartProps<MessageThreadBranchCountState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MessageThreadBranchCount {
  export type State = MessageThreadBranchCountState
  export type Props = MessageThreadBranchCountProps
}
