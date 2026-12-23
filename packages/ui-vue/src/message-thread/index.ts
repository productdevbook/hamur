import { createTextVNode, h } from 'vue'
import type { VNode } from 'vue'
import type {
  ChangeEventDetails,
  MessageThreadInitialPosition,
  MessageThreadLabels,
} from '@hamur/ui-core'
import {
  getMessageThreadPrehydrationScript,
  messageThreadBranchCount,
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
  messageThreadDate,
  messageThreadJumpLabel,
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  messageThreadPrimitive,
  messageThreadTags,
  messageThreadTime,
  messageThreadUnreadLabel,
} from '@hamur/ui-dom'
import type { MessageThreadActions } from '@hamur/ui-dom'
import { keyed } from '../calendar-primitive'
import { usePrehydrationScript } from '../prehydration'
import { createBareParts, createParts, injectInstance, useOption } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'

export { getMessageThreadRowKey, getMessageThreadRows } from '@hamur/ui-core'
export type {
  MessageThreadAnnounce,
  MessageThreadInitialPosition,
  MessageThreadLabels,
  MessageThreadRow,
  MessageThreadRowsOptions,
} from '@hamur/ui-core'

export interface MessageThreadRootState {
  /** Whether the thread stays at its end. */
  following: boolean
  /** The number of messages that arrived since the end was released. */
  unread: number
}
export interface MessageThreadViewportState {
  /** Whether the thread stays at its end. */
  following: boolean
  /** Whether the thread is scrolled to its start. */
  atStart: boolean
}
export interface MessageThreadContentState {}
export interface MessageThreadMessageState {
  own: boolean
  pending: boolean
  groupStart: boolean
  groupEnd: boolean
}
export interface MessageThreadAuthorState {}
export interface MessageThreadTimeState {}
export interface MessageThreadBodyState {}
export interface MessageThreadDateSeparatorState {}
export interface MessageThreadUnreadMarkerState {}
export interface MessageThreadBranchesState {
  branch: number
  branchCount: number
}
export interface MessageThreadBranchPreviousState {
  disabled: boolean
}
export type MessageThreadBranchNextState = MessageThreadBranchPreviousState
export type MessageThreadBranchCountState = MessageThreadBranchesState
export type MessageThreadJumpToEndState = MessageThreadRootState
export interface MessageThreadStatusState {}

export type MessageThreadRootActions = MessageThreadActions
export type MessageThreadRootFollowingChangeEventReason =
  | 'scroll'
  | 'trigger-press'
  | 'imperative-action'
  | 'initial'
export type MessageThreadRootFollowingChangeEventDetails =
  ChangeEventDetails<MessageThreadRootFollowingChangeEventReason>
export type MessageThreadRootLabels = MessageThreadLabels
export type MessageThreadRootInitialPosition = MessageThreadInitialPosition
export type MessageThreadBranchesChangeEventReason = 'previous-press' | 'next-press'
export type MessageThreadBranchesChangeEventDetails =
  ChangeEventDetails<MessageThreadBranchesChangeEventReason>

const text = (value: string) => [createTextVNode(value)] as unknown as VNode[]

const selectNow = (state: { now: number | null }) => state.now
const selectLocale = (_: unknown, options: { locale?: string }) => options.locale
const selectTimeZone = (_: unknown, options: { timeZone?: string }) => options.timeZone

/** What a date or a time is written from, followed by the part that writes it. Call during setup. */
function useDates() {
  const root = injectInstance(messageThreadPrimitive)!
  const now = useOption(root, selectNow)
  const locale = useOption(root, selectLocale)
  const timeZone = useOption(root, selectTimeZone)
  return () => [{ now: now.value }, { locale: locale.value, timeZone: timeZone.value }] as const
}

const viewportLife: PartLife = (instance, props) => {
  const { initialPosition } = instance.options as { initialPosition: MessageThreadInitialPosition }
  const script = usePrehydrationScript(getMessageThreadPrehydrationScript(initialPosition))
  if (!props.renderBeforeHydration || script() == null) return
  return { after: () => [script()] }
}

const dateSeparatorLife: PartLife = (_instance, props) => {
  const dates = useDates()
  return {
    props: keyed(props),
    children: (slot) =>
      slot ??
      (() => {
        const { dateTime, text: day } = messageThreadDate(...dates(), props as never)
        return [h('time', { datetime: dateTime }, day)]
      }),
  }
}

const unreadMarkerLife: PartLife = (instance) => {
  const label = useOption(instance, messageThreadUnreadLabel)
  return { children: (slot) => slot ?? (() => text(label.value)) }
}

const jumpToEndLife: PartLife = (instance) => {
  const label = useOption(instance, messageThreadJumpLabel)
  return { children: (slot) => slot ?? (() => text(label.value)) }
}

const timeLife: PartLife = (_instance, props) => {
  const dates = useDates()
  return {
    children: (slot) => slot ?? (() => text(messageThreadTime(...dates(), props as never).text)),
  }
}

const countLife: PartLife = (instance) => {
  const count = useOption(instance, messageThreadBranchCount)
  return { children: (slot) => slot ?? (() => text(count.value)) }
}

const lives = {
  viewport: viewportLife,
  dateSeparator: dateSeparatorLife,
  unreadMarker: unreadMarkerLife,
  jumpToEnd: jumpToEndLife,
}
const messageLives = { time: timeLife }
const branchesLives = { count: countLife }

/** A Message is given the thread's instance. */
const message: RootCapability = {
  props: {},
  // Log reads an Item's text and place: it binds once mounted, after its parts.
  late: true,
  before() {
    const root = injectInstance(messageThreadPrimitive)
    if (!root) {
      throw new Error(
        'Base UI: MessageThreadRootContext is missing. MessageThread parts must be placed within <MessageThread.Root>.',
      )
    }
    return () => ({ root })
  },
  setup: () => ({ attrs: (attrs) => attrs, after: () => [] }),
}

/** A Branches is given its message's instance. */
const branches: RootCapability = {
  props: {},
  before() {
    const own = injectInstance(messageThreadMessagePrimitive)
    if (!own) {
      throw new Error(
        'Base UI: MessageThreadMessageRootContext is missing. MessageThread.Branches must be placed within <MessageThread.Message>.',
      )
    }
    return () => ({ message: own })
  },
  setup: () => ({ attrs: (attrs) => attrs, after: () => [] }),
}

/** The parts of a MessageThread, written out so that a declaration file names them. */
export type MessageThreadParts = Parts<
  typeof messageThreadPrimitive,
  typeof messageThreadTags,
  {},
  typeof lives
>
export type MessageThreadMessageParts = Parts<
  typeof messageThreadMessagePrimitive,
  typeof messageThreadMessageTags,
  {},
  typeof messageLives
>
export type MessageThreadBranchesParts = Parts<
  typeof messageThreadBranchesPrimitive,
  typeof messageThreadBranchesTags,
  {},
  typeof branchesLives
>

const parts: MessageThreadParts = createParts(
  messageThreadPrimitive,
  messageThreadTags,
  undefined,
  lives,
)
const messageParts: MessageThreadMessageParts = createBareParts(
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  message,
  messageLives,
)
const branchesParts: MessageThreadBranchesParts = createBareParts(
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
  branches,
  branchesLives,
)

/** Groups the parts of a conversation. Renders a `<div>` element. */
export const MessageThreadRoot = parts.Root
/**
 * The scroll container, focusable and with the `log` role. Name it with `aria-label` or
 * `aria-labelledby`. Renders a `<div>` element.
 */
export const MessageThreadViewport = parts.Viewport
/** The box that holds the messages and grows with them. Renders a `<div>` element. */
export const MessageThreadContent = parts.Content
/** One message, named by its Author and Time. Renders an `<article>` element. */
export const MessageThreadMessage = messageParts.Root
/** Who wrote the message. Renders a `<span>` element. */
export const MessageThreadAuthor = messageParts.Author
/** When the message was written. Renders a `<time>` element. */
export const MessageThreadTime = messageParts.Time
/** What the message says: the only part of it that is announced. Renders a `<div>` element. */
export const MessageThreadBody = messageParts.Body
/** The heading of a day. Renders an `<h3>` element. */
export const MessageThreadDateSeparator = parts.DateSeparator
/** Marks the first unread message. Renders a `<div>` element. */
export const MessageThreadUnreadMarker = parts.UnreadMarker
/** The controls of a message's alternative replies. Renders a `<div>` element. */
export const MessageThreadBranches = branchesParts.Root
/** Shows the branch before. Renders a `<button>` element. */
export const MessageThreadBranchPrevious = branchesParts.Previous
/** Shows the branch after. Renders a `<button>` element. */
export const MessageThreadBranchNext = branchesParts.Next
/** The place of the branch shown among all of them. Renders a `<span>` element. */
export const MessageThreadBranchCount = branchesParts.Count
/** Scrolls to the end and follows it again. Renders a `<button>` element. */
export const MessageThreadJumpToEnd = parts.JumpToEnd
/** The visually hidden live region new messages are announced in. Renders a `<div>` element. */
export const MessageThreadStatus = parts.Status

export const MessageThread = {
  Root: MessageThreadRoot,
  Viewport: MessageThreadViewport,
  Content: MessageThreadContent,
  Message: MessageThreadMessage,
  Author: MessageThreadAuthor,
  Time: MessageThreadTime,
  Body: MessageThreadBody,
  DateSeparator: MessageThreadDateSeparator,
  UnreadMarker: MessageThreadUnreadMarker,
  Branches: MessageThreadBranches,
  BranchPrevious: MessageThreadBranchPrevious,
  BranchNext: MessageThreadBranchNext,
  BranchCount: MessageThreadBranchCount,
  JumpToEnd: MessageThreadJumpToEnd,
  Status: MessageThreadStatus,
}
