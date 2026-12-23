import type { Snippet } from 'svelte'
import type {
  TimerAction,
  TimerCompleteEventDetails,
  TimerLabels,
  TimerLargestUnit,
  TimerMode,
  TimerRootActions,
  TimerStatus,
  TimerTarget,
  TimerTime,
  TimerUnit,
  TimerUnitDisplay,
  TimerValue,
  TimerValueChangeEventDetails,
  TimerValueChangeReason,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface TimerRootState {
  /**
   * Where the run is: `idle` before it starts, `running`, `paused`, or `completed` once the time
   * has reached its end.
   */
  status: TimerStatus
  /** Whether the timer counts down or up. */
  mode: TimerMode
  /** Whether the time is past its end with `overtime`. */
  overtime: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether a `target` countdown waits for mount to draw its time. */
  pending: boolean
}

export type TimerRootValueChangeEventReason = TimerValueChangeReason
export type TimerRootValueChangeEventDetails = TimerValueChangeEventDetails
export type TimerRootCompleteEventDetails = TimerCompleteEventDetails
export type { TimerRootActions }
export type TimerRootLabels = TimerLabels
export type TimerRootValue = TimerValue
export type TimerRootTime = TimerTime

export interface TimerRootProps extends PartProps<TimerRootState> {
  /**
   * Whether the timer shows the time left or the time elapsed.
   * @default 'countdown'
   */
  mode?: TimerMode | undefined
  /** A countdown's length, or a stopwatch's limit, in milliseconds. */
  duration?: number | undefined
  /** An instant to count down to on the wall clock; runs from mount. */
  target?: TimerTarget | undefined
  /**
   * The run: the milliseconds run before `startedAt`, and the wall-clock start of the current
   * run (`null` when not running). To render an uncontrolled timer, use `defaultValue` instead.
   */
  value?: TimerValue | undefined
  /**
   * The run when the timer is initially rendered.
   * @default { elapsed: 0, startedAt: null }
   */
  defaultValue?: TimerValue | undefined
  /** Event handler called when an action or the completion changes the run; never per tick. */
  onValueChange?:
    | ((value: TimerValue, eventDetails: TimerRootValueChangeEventDetails) => void)
    | undefined
  /**
   * Whether the timer starts once after mount.
   * @default false
   */
  autoStart?: boolean | undefined
  /**
   * The step of the shown time, in milliseconds.
   * @default 1000
   */
  interval?: number | undefined
  /**
   * The largest unit the time is balanced into: `'hours'` shows 50:00:00 for two days and two
   * hours.
   * @default 'days'
   */
  largestUnit?: TimerLargestUnit | undefined
  /**
   * Whether the time keeps counting past its end.
   * @default false
   */
  overtime?: boolean | undefined
  /**
   * Shown times, in milliseconds, at which the status region says the time.
   * @default []
   */
  announce?: readonly number[] | undefined
  /**
   * The locale of the digits, the separators and the unit words. Defaults to the user's runtime
   * locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** The texts, in English by default: the Triggers' names and the announcements. */
  labels?: Partial<TimerLabels> | undefined
  /**
   * The clock, read on every tick and action.
   * @default Date.now
   */
  now?: (() => number) | undefined
  /** Event handler called on each change of the shown time while the page is visible. */
  onTick?: ((time: TimerTime) => void) | undefined
  /** Event handler called once per run when the time reaches its end. */
  onComplete?: ((eventDetails: TimerRootCompleteEventDetails) => void) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A ref to imperative actions: `start()`, `pause()`, `resume()`, `toggle()`, `reset()`,
   * `restart()`, `add(ms)`, `getTime()` and `getValue()`.
   */
  actionsRef?: { current: TimerRootActions | null } | undefined
}

export interface TimerStatusProps extends PartProps<unknown> {}

export interface TimerLabelState extends TimerRootState {}

export interface TimerLabelProps extends PartProps<TimerLabelState> {}

export interface TimerValueState extends TimerRootState {}

export interface TimerValueProps extends Pick<
  PartProps<TimerValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * Replaces the drawn text, never the spoken one: Segments, or a snippet of the drawn text and
   * the time.
   */
  children?: Snippet<[formatted: string, time: TimerTime]> | undefined
}

export interface TimerValueSpokenProps extends PartProps<unknown> {}

export interface TimerValueDrawnProps extends PartProps<unknown> {}

export interface TimerSegmentState extends TimerRootState {
  /** The unit the segment shows. */
  unit: TimerUnit
}

export interface TimerSegmentProps extends PartProps<TimerSegmentState> {
  /** The unit the segment shows. */
  unit: TimerUnit
}

export interface TimerSegmentLabelState extends TimerRootState {
  /** The unit the label names. */
  unit: TimerUnit
}

export interface TimerSegmentLabelProps extends PartProps<TimerSegmentLabelState> {
  /** The unit the label names. */
  unit: TimerUnit
  /**
   * The length of the word: "minutes", "min" or "m".
   * @default 'long'
   */
  unitDisplay?: TimerUnitDisplay | undefined
}

export interface TimerSeparatorState extends TimerRootState {}

export interface TimerSeparatorProps extends PartProps<TimerSeparatorState> {}

export interface TimerTriggerState extends TimerRootState {
  /** The action the button performs. */
  action: TimerAction
}

export interface TimerTriggerProps extends PartProps<TimerTriggerState> {
  /** What the button does: `toggle` starts, pauses, resumes or restarts by status. */
  action: TimerAction
  /**
   * The milliseconds an `add` button adds. A negative amount changes nothing.
   * @default 60000
   */
  amount?: number | undefined
  /**
   * Whether the button stays focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}
