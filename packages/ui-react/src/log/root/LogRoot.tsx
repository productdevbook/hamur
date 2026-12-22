'use client'
import type * as React from 'react'
import type { ChangeEventDetails, LogAnnounce, LogLabels } from '@hamur/ui-core'
import { logPrimitive, logTags } from '@hamur/ui-dom/log'
import type { LogActions } from '@hamur/ui-dom/log'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const logParts = createParts(logPrimitive, logTags)

/** The Root's instance; a part outside a Root throws. */
export const useLogInstance = () => useRootInstance(instanceContext(logPrimitive), 'Log')

/**
 * Groups the parts of a log: lines that are added at the end, such as a chat or live output.
 * Renders a `<div>` element.
 */
export const LogRoot = logParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<LogRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export type LogRootFollowingChangeEventReason = 'scroll' | 'trigger-press' | 'imperative-action'

export type LogRootFollowingChangeEventDetails =
  ChangeEventDetails<LogRootFollowingChangeEventReason>

export type LogRootActions = LogActions

export type LogRootAnnounce = LogAnnounce

export type LogRootLabels = LogLabels

export interface LogRootProps extends BaseUIComponentProps<'div', LogRootState> {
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
    | ((following: boolean, eventDetails: LogRoot.FollowingChangeEventDetails) => void)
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
  actionsRef?: React.RefObject<LogRoot.Actions | null> | undefined
}

export namespace LogRoot {
  export type State = LogRootState
  export type Props = LogRootProps
  export type FollowingChangeEventReason = LogRootFollowingChangeEventReason
  export type FollowingChangeEventDetails = LogRootFollowingChangeEventDetails
  export type Actions = LogRootActions
  export type Announce = LogRootAnnounce
  export type Labels = LogRootLabels
}
