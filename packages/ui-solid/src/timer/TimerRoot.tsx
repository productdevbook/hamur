import { createComponent, createEffect, merge, onSettled, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  TimerCompleteEventDetails,
  TimerLabels,
  TimerLargestUnit,
  TimerMode,
  TimerRootActions,
  TimerStatus,
  TimerTarget,
  TimerTime,
  TimerValue,
  TimerValueChangeEventDetails,
  TimerValueChangeReason,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { timerPrimitive, timerTags } from '@hamur/ui-dom/timer'
import type { TimerApi } from '@hamur/ui-dom/timer'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import {
  createParts,
  detachedInstance,
  instanceContext,
  usePart,
  useSelect,
} from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const selectValue = (state: { value: unknown }) => state.value

/** The status region as the Root's last child; the controller syncs after every commit. */
const timerRoot: RootCapability = (instance, options, props) => {
  const value = useSelect(instance, selectValue)
  const status = usePart(instance, 'status', {}, 'div')
  const commit = () => untrack(() => (instance.api as unknown as TimerApi).sync())
  return {
    props: merge(props, {
      get children() {
        return followedBy(props.children, status)
      },
    }),
    after: () => {
      onSettled(commit)
      createEffect(
        () => [
          options.mode,
          options.duration,
          options.target,
          options.interval,
          options.largestUnit,
          options.overtime,
          options.locale,
          options.labels,
          options.value,
          options.defaultValue,
          value(),
        ],
        commit,
        { defer: true },
      )
    },
  }
}

export const timerParts = createParts(timerPrimitive, timerTags, timerRoot)

const RootContext = instanceContext(timerPrimitive)

// The instance of parts rendered outside a Root: no time and no state, and they warn.
let outside: AnyInstance | undefined

/** The Root's instance, or outside one the instance whose parts show nothing and warn. */
export function useTimerInstance(): AnyInstance {
  const instance = useContext(RootContext)
  if (instance) return instance
  if (!outside) {
    outside = detachedInstance(timerPrimitive) as AnyInstance
    outside.update({ outside: true } as never)
  }
  return outside
}

/**
 * Groups all parts of the timer: a countdown or a stopwatch with its controls. Renders a `<div>`
 * element, with the status region as its last child.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerRoot(props: TimerRootProps): JSX.Element {
  return createComponent(timerParts.Root, props as never)
}

export interface TimerRootState {
  /**
   * Where the run is: `idle` before it starts, `running`, `paused`, or `completed` once the time
   * has reached its end.
   */
  status: TimerStatus
  /**
   * Whether the timer counts down or up.
   */
  mode: TimerMode
  /**
   * Whether the time is past its end with `overtime`.
   */
  overtime: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether a `target` countdown waits for mount to draw its time.
   */
  pending: boolean
}

export type TimerRootValueChangeEventReason = TimerValueChangeReason
export type TimerRootValueChangeEventDetails = TimerValueChangeEventDetails
export type TimerRootCompleteEventDetails = TimerCompleteEventDetails

export interface TimerRootProps
  extends
    PartProps<TimerRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the timer shows the time left or the time elapsed.
   * @default 'countdown'
   */
  mode?: TimerMode | undefined
  /**
   * A countdown's length, or a stopwatch's limit, in milliseconds.
   */
  duration?: number | undefined
  /**
   * An instant to count down to on the wall clock; runs from mount.
   */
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
  /**
   * Event handler called when an action or the completion changes the run; never per tick.
   */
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
   * locale. When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The texts, in English by default: the Triggers' names and the announcements.
   */
  labels?: Partial<TimerLabels> | undefined
  /**
   * The clock, read on every tick and action.
   * @default Date.now
   */
  now?: (() => number) | undefined
  /**
   * Event handler called on each change of the shown time while the page is visible.
   */
  onTick?: ((time: TimerTime) => void) | undefined
  /**
   * Event handler called once per run when the time reaches its end.
   */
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

export namespace TimerRoot {
  export type State = TimerRootState
  export type Props = TimerRootProps
  export type ValueChangeEventReason = TimerRootValueChangeEventReason
  export type ValueChangeEventDetails = TimerRootValueChangeEventDetails
  export type CompleteEventDetails = TimerRootCompleteEventDetails
  export type Actions = TimerRootActions
  export type Labels = TimerLabels
  export type Value = TimerValue
  export type Time = TimerTime
}
