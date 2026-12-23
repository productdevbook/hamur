import { createTextVNode } from 'vue'
import type { VNode } from 'vue'
import type { ChangeEventDetails } from '@hamur/ui-core'
import { getLogPrehydrationScript, logJumpLabel, logPrimitive, logTags } from '@hamur/ui-dom'
import type { LogActions } from '@hamur/ui-dom'
import { keyed } from '../calendar-primitive'
import { usePrehydrationScript } from '../prehydration'
import { createParts, useOption } from '../primitive'
import type { PartLife, Parts } from '../primitive'

export type { LogAnnounce, LogLabels } from '@hamur/ui-core'

export interface LogRootState {
  /** Whether the log stays at its end. */
  following: boolean
  /** The number of items that arrived since the end was released. */
  unread: number
}
export interface LogViewportState {
  /** Whether the log stays at its end. */
  following: boolean
  /** Whether the log is scrolled to its start. */
  atStart: boolean
}
export interface LogContentState {}
export interface LogItemState {
  /** Whether the item is still being written. */
  pending: boolean
}
export type LogJumpToEndState = LogRootState
export interface LogStatusState {}

export type LogRootActions = LogActions
export type LogRootFollowingChangeEventReason = 'scroll' | 'trigger-press' | 'imperative-action'
export type LogRootFollowingChangeEventDetails =
  ChangeEventDetails<LogRootFollowingChangeEventReason>

const viewportLife: PartLife = (_instance, props) => {
  const script = usePrehydrationScript(getLogPrehydrationScript())
  if (!props.renderBeforeHydration || script() == null) return
  return { after: () => [script()] }
}

const itemLife: PartLife = (_instance, props) => ({ props: keyed(props) })

const jumpToEndLife: PartLife = (instance) => {
  const label = useOption(instance, logJumpLabel)
  return {
    children: (slot) => slot ?? (() => [createTextVNode(label.value)] as unknown as VNode[]),
  }
}

const lives = {
  viewport: viewportLife,
  item: itemLife,
  jumpToEnd: jumpToEndLife,
}

/** The parts of a Log, written out so that a declaration file names them. */
export type LogParts = Parts<typeof logPrimitive, typeof logTags, {}, typeof lives>

const parts: LogParts = createParts(logPrimitive, logTags, undefined, lives)

/**
 * Groups the parts of a log: lines that are added at the end, such as a chat or live output.
 * Renders a `<div>` element.
 */
export const LogRoot = parts.Root
/**
 * The scroll container, focusable and with the `log` role. Name it with `aria-label` or
 * `aria-labelledby`. Renders a `<div>` element.
 */
export const LogViewport = parts.Viewport
/** The box that holds the items and grows with them. Renders a `<div>` element. */
export const LogContent = parts.Content
/** One line or message: what is counted and announced. Renders a `<div>` element. */
export const LogItem = parts.Item
/**
 * Scrolls to the end and follows it again. Rendered only while the end is not followed; without
 * content it says how many items are new. Renders a `<button>` element.
 */
export const LogJumpToEnd = parts.JumpToEnd
/** The visually hidden live region new items are announced in. Renders a `<div>` element. */
export const LogStatus = parts.Status

export const Log = {
  Root: LogRoot,
  Viewport: LogViewport,
  Content: LogContent,
  Item: LogItem,
  JumpToEnd: LogJumpToEnd,
  Status: LogStatus,
}
