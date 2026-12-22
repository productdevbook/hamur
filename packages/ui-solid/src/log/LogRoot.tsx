import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ChangeEventDetails, LogAnnounce, LogLabels } from '@hamur/ui-core'
import { logPrimitive, logTags } from '@hamur/ui-dom/log'
import type { LogActions } from '@hamur/ui-dom/log'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'
import type { RefInput } from '../internals/refs'

export const logParts = createParts(logPrimitive, logTags)

export const useLogInstance = () => useRootInstance(logPrimitive, 'Log')

export interface LogRootState {
  /**
   * Whether the log stays at its end.
   */
  following: boolean
  /**
   * The number of items that arrived since the end was released.
   */
  unread: number
}

export type LogRootActions = LogActions

export type LogRootFollowingChangeEventReason = 'scroll' | 'trigger-press' | 'imperative-action'

export type LogRootFollowingChangeEventDetails =
  ChangeEventDetails<LogRootFollowingChangeEventReason>

/**
 * Groups the parts of a log: lines that are added at the end, such as a chat or live output.
 * Renders a `<div>` element.
 */
export function LogRoot(props: LogRootProps): JSX.Element {
  return createComponent(logParts.Root, props as never)
}

export interface LogRootProps
  extends
    PartProps<LogRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
  /**
   * Event handler called when the log follows its end or is released from it.
   */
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
  /**
   * A ref to imperative actions: `scrollToEnd()`.
   */
  actionsRef?: RefInput<LogRootActions>
}

export namespace LogRoot {
  export type State = LogRootState
  export type Props = LogRootProps
}
