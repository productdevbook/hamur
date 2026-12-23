import type { ChangeEventDetails, LogAnnounce, LogLabels } from '@hamur/ui-core'
import type { LogActions } from '@hamur/ui-dom/log'
import type { PartProps } from '../internals/primitive.svelte'

export interface LogRootState {
  /** Whether the log stays at its end. */
  following: boolean
  /** The number of items that arrived since the end was released. */
  unread: number
}

export type LogRootActions = LogActions

export type LogRootFollowingChangeEventReason = 'scroll' | 'trigger-press' | 'imperative-action'

export type LogRootFollowingChangeEventDetails =
  ChangeEventDetails<LogRootFollowingChangeEventReason>

export interface LogRootProps extends PartProps<LogRootState> {
  /**
   * Whether the log stays at its end as lines are added. Scrolling away from the end releases
   * it; returning to the end follows again.
   */
  following?: boolean | undefined
  /**
   * Whether the log stays at its end when the component is initially rendered.
   * @default true
   */
  defaultFollowing?: boolean | undefined
  /** Event handler called when the log follows its end or is released from it. */
  onFollowingChange?:
    | ((following: boolean, eventDetails: LogRootFollowingChangeEventDetails) => void)
    | undefined
  /**
   * How close to the end counts as at the end, in px.
   * @default 16
   */
  endThreshold?: number | undefined
  /**
   * What screen readers hear of new Items: their `text`, only their `count`, or nothing (`off`).
   * `native` leaves the announcements to the browser and the `log` role, for plain appended text.
   * @default 'text'
   */
  announce?: LogAnnounce | undefined
  /**
   * How long new Items are collected before they are announced together, in milliseconds.
   * @default 1000
   */
  announceDelay?: number | undefined
  /**
   * The most Items announced by their text at once; above it their number is announced.
   * @default 3
   */
  announceLimit?: number | undefined
  /**
   * The texts, in English by default: JumpToEnd's (`jumpToEnd`, and `unread` with new Items) and
   * the announcement of several Items (`added`). `{count}` is replaced; an empty `added` is not
   * announced.
   */
  labels?: Partial<LogLabels> | undefined
  /** A ref to imperative actions: `scrollToEnd()`. */
  actionsRef?: { current: LogRootActions | null } | undefined
}

export interface LogViewportState {
  /** Whether the log stays at its end. */
  following: boolean
  /** Whether the log is scrolled to its start. */
  atStart: boolean
}

export interface LogViewportProps extends PartProps<LogViewportState> {
  /**
   * Whether to render an inline script that scrolls to the end before the page hydrates, so
   * server-rendered HTML shows the latest lines at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export interface LogContentState {}

export interface LogContentProps extends PartProps<LogContentState> {}

export interface LogItemState {
  /** Whether the item is still being written. */
  pending: boolean
}

export interface LogItemProps extends PartProps<LogItemState> {
  /**
   * Whether the item is still being written. It is announced once, when this turns `false`.
   * @default false
   */
  pending?: boolean | undefined
  /**
   * Whether the item is announced. Pass `false` for the reader's own message or a noisy line.
   * @default true
   */
  announce?: boolean | undefined
}

export type LogJumpToEndState = LogRootState

export interface LogJumpToEndProps extends PartProps<LogJumpToEndState> {
  /**
   * Whether to keep the button in the DOM, `inert`, while the log follows its end.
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

export interface LogStatusState {}

export interface LogStatusProps extends PartProps<LogStatusState> {}
