import { createComponent, createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import type { ReasoningDisclosureRunStatus } from '@hamur/ui-core'
import {
  getReasoningDisclosurePanelAnimationOverride,
  reasoningDisclosureTimeText,
} from '@hamur/ui-dom/reasoning-disclosure'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { reasoningDisclosureParts, useReasoningDisclosureInstance } from './ReasoningDisclosureRoot'

export interface ReasoningDisclosureTriggerState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the trigger or the component is disabled. */
  disabled: boolean
}

export interface ReasoningDisclosureTriggerProps
  extends
    PartProps<ReasoningDisclosureTriggerState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

/**
 * A button that opens and closes the panel. Its label is yours.
 * Renders a `<button>` element.
 */
export function ReasoningDisclosureTrigger(props: ReasoningDisclosureTriggerProps): JSX.Element {
  return createComponent(reasoningDisclosureParts.Trigger, props as never)
}

export namespace ReasoningDisclosureTrigger {
  export type State = ReasoningDisclosureTriggerState
  export type Props = ReasoningDisclosureTriggerProps
}

export interface ReasoningDisclosureTimeState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
}

export interface ReasoningDisclosureTimeProps
  extends
    PartProps<ReasoningDisclosureTimeState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * How long the work has taken, in words; empty when it is not known. Place it inside the trigger.
 * Renders a `<span>` element.
 */
export function ReasoningDisclosureTime(props: ReasoningDisclosureTimeProps): JSX.Element {
  const instance = useReasoningDisclosureInstance()
  const text = useSelect(instance, reasoningDisclosureTimeText)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      return children() === undefined ? text() : children()
    },
  })
  return usePart(instance, 'time', part as UsePartProps, 'span')
}

export namespace ReasoningDisclosureTime {
  export type State = ReasoningDisclosureTimeState
  export type Props = ReasoningDisclosureTimeProps
}

export interface ReasoningDisclosurePanelState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}

export interface ReasoningDisclosurePanelProps
  extends
    PartProps<ReasoningDisclosurePanelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"` to hide the element
   * without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
  /** The id of the panel. */
  id?: string | undefined
}

/**
 * The panel with the output.
 * Renders a `<div>` element.
 */
export function ReasoningDisclosurePanel(props: ReasoningDisclosurePanelProps): JSX.Element {
  const instance = useReasoningDisclosureInstance()
  const part = merge(omit(props, 'id'), {
    get id() {
      return props.id || undefined
    },
    style(state: ReasoningDisclosurePanelState) {
      const own = typeof props.style === 'function' ? props.style(state) : props.style
      if (!getReasoningDisclosurePanelAnimationOverride(instance)) return own
      const text = typeof own === 'object' && own ? styleToString(own) : own
      return text ? `${text};animation-name:none` : 'animation-name:none'
    },
  })
  return usePart(instance, 'panel', part as UsePartProps, 'div')
}

export namespace ReasoningDisclosurePanel {
  export type State = ReasoningDisclosurePanelState
  export type Props = ReasoningDisclosurePanelProps
}

export interface ReasoningDisclosureViewportState {
  /** Whether the viewport stays at its end. */
  following: boolean
  /** Whether the viewport is scrolled to its start. */
  atStart: boolean
}

export interface ReasoningDisclosureViewportProps
  extends
    PartProps<ReasoningDisclosureViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * How close to the end counts as at the end, in px.
   * @default 16
   */
  endThreshold?: number | undefined
}

/**
 * A scroll container inside the panel that stays at its end while the work runs, until the reader
 * scrolls back. Without it the panel grows.
 * Renders a `<div>` element.
 */
export function ReasoningDisclosureViewport(props: ReasoningDisclosureViewportProps): JSX.Element {
  return createComponent(reasoningDisclosureParts.Viewport, props as never)
}

export namespace ReasoningDisclosureViewport {
  export type State = ReasoningDisclosureViewportState
  export type Props = ReasoningDisclosureViewportProps
}

export interface ReasoningDisclosureStatusState {}

export interface ReasoningDisclosureStatusProps
  extends
    PartProps<ReasoningDisclosureStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * The visually hidden live region that says once that the work has ended. Place it outside the
 * trigger and the panel, and leave it out inside a log.
 * Renders a `<div>` element.
 */
export function ReasoningDisclosureStatus(props: ReasoningDisclosureStatusProps): JSX.Element {
  return createComponent(reasoningDisclosureParts.Status, props as never)
}

export namespace ReasoningDisclosureStatus {
  export type State = ReasoningDisclosureStatusState
  export type Props = ReasoningDisclosureStatusProps
}
