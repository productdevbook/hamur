import type {
  ReasoningDisclosureDurationChangeEventDetails,
  ReasoningDisclosureLabels,
  ReasoningDisclosureOpenChangeEventDetails,
  ReasoningDisclosureRunStatus,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface ReasoningDisclosureRootState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}

export interface ReasoningDisclosureTriggerState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the trigger or the component is disabled. */
  disabled: boolean
}

export interface ReasoningDisclosureTimeState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
}

export interface ReasoningDisclosurePanelState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}

export interface ReasoningDisclosureViewportState {
  /** Whether the viewport stays at its end. */
  following: boolean
  /** Whether the viewport is scrolled to its start. */
  atStart: boolean
}

export interface ReasoningDisclosureStatusState {}

export type ReasoningDisclosureRootOpenChangeEventReason =
  ReasoningDisclosureOpenChangeEventDetails['reason']
export type ReasoningDisclosureRootOpenChangeEventDetails =
  ReasoningDisclosureOpenChangeEventDetails
export type ReasoningDisclosureRootDurationChangeEventDetails =
  ReasoningDisclosureDurationChangeEventDetails

export interface ReasoningDisclosureRootProps extends PartProps<ReasoningDisclosureRootState> {
  /**
   * Where the work stands: `running` while output streams in, then `done` or `error`.
   * @default 'done'
   */
  status?: ReasoningDisclosureRunStatus | undefined
  /**
   * Whether the panel is currently open.
   *
   * To render an uncontrolled block, use the `defaultOpen` prop instead.
   */
  open?: boolean | undefined
  /**
   * Whether the panel is initially open.
   *
   * To render a controlled block, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the panel is opened or closed. A run asks with the reasons
   * `run-start` and `run-end`.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: ReasoningDisclosureRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Whether the panel opens when `status` becomes `running`, unless the reader has opened or
   * closed it before.
   * @default true
   */
  openWhileRunning?: boolean | undefined
  /**
   * Whether a panel that opened by itself closes when `status` becomes `done`. It stays open on
   * `error`, and once the reader has pressed the trigger, focused or selected something in the panel
   * or scrolled back in the viewport.
   * @default true
   */
  closeWhenDone?: boolean | undefined
  /**
   * How long the panel stays open after the work is done, in milliseconds.
   * @default 1000
   */
  closeDelay?: number | undefined
  /**
   * How long the work took, in milliseconds, when it is known: a stored message shows its time
   * this way. It wins over the measured time.
   */
  duration?: number | undefined
  /**
   * When the work started, in milliseconds since the epoch, for a run that began before the
   * component was mounted.
   */
  startedAt?: number | undefined
  /**
   * Event handler called once when a run ends, with its measured time in milliseconds.
   */
  onDurationChange?:
    | ((duration: number, eventDetails: ReasoningDisclosureRootDurationChangeEventDetails) => void)
    | undefined
  /**
   * The texts announced when a run ends, in English by default. `{time}` is replaced; an empty
   * text announces nothing.
   */
  labels?: Partial<ReasoningDisclosureLabels> | undefined
  /**
   * The locale of the time. Defaults to the runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface ReasoningDisclosureTriggerProps extends PartProps<ReasoningDisclosureTriggerState> {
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

export interface ReasoningDisclosureTimeProps extends PartProps<ReasoningDisclosureTimeState> {}

export interface ReasoningDisclosurePanelProps extends PartProps<ReasoningDisclosurePanelState> {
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
}

export interface ReasoningDisclosureViewportProps extends PartProps<ReasoningDisclosureViewportState> {
  /**
   * How close to the end counts as at the end, in px.
   * @default 16
   */
  endThreshold?: number | undefined
}

export interface ReasoningDisclosureStatusProps extends PartProps<ReasoningDisclosureStatusState> {}
