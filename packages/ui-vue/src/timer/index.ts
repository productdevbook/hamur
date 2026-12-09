import { createTextVNode, h, onMounted, onUpdated, shallowRef, watch } from 'vue'
import type { VNode } from 'vue'
import { getTimerUnits } from '@hamur/ui-core'
import type {
  TimerAction,
  TimerCompleteEventDetails,
  TimerLabels,
  TimerRootActions,
  TimerStatus,
  TimerTime,
  TimerUnit,
  TimerMode,
  TimerValueChangeEventDetails,
  TimerValueChangeReason,
} from '@hamur/ui-core'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import {
  getTimerSegmentLabelText,
  getTimerSegmentText,
  getTimerSeparatorText,
  getTimerValueText,
  timerPrimitive,
  timerTags,
} from '@hamur/ui-dom/timer'
import type { TimerApi } from '@hamur/ui-dom/timer'
import { labelledLife } from '../labelledLife'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'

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
export type TimerLabelState = TimerRootState
export type TimerValueState = TimerRootState
export type TimerSeparatorState = TimerRootState
export interface TimerSegmentState extends TimerRootState {
  /** The unit the segment shows. */
  unit: TimerUnit
}
export interface TimerSegmentLabelState extends TimerRootState {
  /** The unit the label names. */
  unit: TimerUnit
}
export interface TimerTriggerState extends TimerRootState {
  /** The action the button performs. */
  action: TimerAction
}

export type TimerRootValueChangeEventReason = TimerValueChangeReason
export type TimerRootValueChangeEventDetails = TimerValueChangeEventDetails
export type TimerRootCompleteEventDetails = TimerCompleteEventDetails
export type TimerRootLabels = TimerLabels
export type { TimerRootActions, TimerTime }

/** The Value's default scoped slot. */
export interface TimerValueSlotProps {
  /** The drawn text: "4:59". */
  formatted: string
  /** The shown time. */
  time: TimerTime
}

const DATA_ATTRIBUTES = {
  /** Present while the timer has not started. */
  idle: 'data-idle',
  /** Present while the timer runs. */
  running: 'data-running',
  /** Present while the timer is paused. */
  paused: 'data-paused',
  /** Present once the time has reached its end. */
  completed: 'data-completed',
  /** Present while the time is past its end with `overtime`. */
  overtime: 'data-overtime',
  /** Present when the component is disabled. */
  disabled: 'data-disabled',
  /** Present while a `target` countdown waits for mount to draw its time. */
  pending: 'data-pending',
} as const

const UNIT_DATA_ATTRIBUTES = {
  ...DATA_ATTRIBUTES,
  /** The unit the part shows. */
  unit: 'data-unit',
} as const

export const TimerRootDataAttributes = DATA_ATTRIBUTES
export const TimerLabelDataAttributes = DATA_ATTRIBUTES
export const TimerValueDataAttributes = DATA_ATTRIBUTES
export const TimerSeparatorDataAttributes = DATA_ATTRIBUTES
export const TimerSegmentDataAttributes = UNIT_DATA_ATTRIBUTES
export const TimerSegmentLabelDataAttributes = UNIT_DATA_ATTRIBUTES
export const TimerTriggerDataAttributes = {
  ...DATA_ATTRIBUTES,
  /** The action the button performs. */
  action: 'data-action',
} as const
export const TimerRootCssVars = {
  /** The fraction of `duration` elapsed, from 0 to 1. Not set without `duration`. */
  progress: '--timer-progress',
} as const

const selectValue = (state: { value: unknown }) => state.value
const selectValueText = (state: any, options: any) =>
  options.outside ? null : getTimerValueText(state, options)

const EMPTY_TIME = getTimerUnits(0, 'days')

/** The status region is the Root's last child; the controller syncs after every commit. */
const timerRoot: RootCapability = {
  props: {},
  detached: { outside: true },
  late: true,
  setup(instance, props) {
    const value = useOption(instance, selectValue)
    const sync = () => (instance.api as unknown as TimerApi).sync()
    onMounted(sync)
    onUpdated(sync)
    watch(() => Object.values(props), sync, { flush: 'post' })
    return {
      attrs(rest) {
        void value.value
        return rest
      },
      after: () => [],
      end: (): VNode[] => [h(parts.Status)],
    }
  },
}

const text = (content: string | undefined) =>
  content === undefined ? [] : [createTextVNode(content)]

/** The Label counts itself once mounted: the Value is named by it from then on. */
const labelLife: PartLife = () => {}

const valueBase = labelledLife()
/** The hidden long form for screen readers and the drawn text, or the author's children outside a Root. */
const valueLife: PartLife = (instance, props, attrs, element, expose) => {
  const made = valueBase(instance, props, attrs, element, expose)!
  const view = useOption(instance, selectValueText)
  const outside = Boolean((instance.options as { outside?: boolean }).outside)
  return {
    ...made,
    children:
      (slot) =>
      ({ state }) => {
        const shown = view.value
        if (outside || !shown)
          return slot?.({ formatted: '', time: EMPTY_TIME, state } as never) ?? []
        return [
          h(parts.ValueSpoken, null, () => text(shown.spoken)),
          h(parts.ValueDrawn, null, () =>
            slot
              ? slot({ formatted: shown.formatted, time: shown.time, state } as never)
              : text(shown.formatted),
          ),
        ]
      },
  }
}

const segmentLife: PartLife = (instance, props) => ({
  children: (slot) =>
    slot ??
    (() =>
      text(
        getTimerSegmentText(
          instance.state as never,
          instance.options as never,
          props.unit as TimerUnit,
        ),
      )),
})

const segmentLabelLife: PartLife = (instance, props) => ({
  children: (slot) =>
    slot ??
    (() =>
      text(
        getTimerSegmentLabelText(
          instance.state as never,
          instance.options as never,
          props.unit as TimerUnit,
          props.unitDisplay as never,
        ),
      )),
})

const separatorLife: PartLife = (instance) => ({
  children: (slot) =>
    slot ?? (() => text(getTimerSeparatorText(instance.state as never, instance.options as never))),
})

const triggerBase = labelledLife({ slot: 'trigger' })
/** A Trigger with a visible name takes no generated `aria-label`: its text is read from the DOM once it renders. */
const triggerLife: PartLife = (instance, props, attrs, element, expose) => {
  const made = triggerBase(instance, props, attrs, element, expose)!
  const rendered = shallowRef<string>()
  const read = () => {
    const target = element() as HTMLElement | undefined
    const content = target ? getClipboardTriggerText(target) : undefined
    if (content !== undefined && content !== rendered.value) rendered.value = content
  }
  onMounted(read)
  onUpdated(read)
  expose?.({
    rootRef: {
      get current() {
        return (element() as HTMLElement | undefined) ?? null
      },
    },
  })
  return {
    ...made,
    props: new Proxy(made.props!, {
      get: (target, key) =>
        key === 'text' && rendered.value !== undefined ? rendered.value : target[key as string],
    }),
  }
}

const parts = createParts(
  timerPrimitive,
  timerTags,
  timerRoot,
  {
    label: labelLife,
    value: valueLife,
    segment: segmentLife,
    segmentLabel: segmentLabelLife,
    separator: separatorLife,
    trigger: triggerLife,
  },
  true,
)

/**
 * Groups all parts of the timer: a countdown or a stopwatch with its controls. Renders a `<div>`
 * element, with the status region as its last child.
 */
export const TimerRoot = parts.Root

/**
 * Names the Value: what the time measures.
 * Renders a `<span>` element.
 */
export const TimerLabel = parts.Label

/**
 * The time: a hidden long form for screen readers and the drawn text, or the Segments in its
 * default slot. The default scoped slot `{ formatted, time }` replaces the drawn text, never the
 * spoken one. Its name is the Label.
 * Renders a `<time>` element.
 */
export const TimerValue = parts.Value

/**
 * One unit of the time, balanced from `largestUnit` and padded to two digits. Place it inside
 * the Value.
 * Renders a `<span>` element.
 */
export const TimerSegment = parts.Segment

/**
 * The word of a unit for its value in the locale: "minute" or "minutes". Its default slot
 * replaces it.
 * Renders a `<span>` element.
 */
export const TimerSegmentLabel = parts.SegmentLabel

/**
 * The locale's time separator between Segments: ":" in English. Its default slot replaces it.
 * Renders a `<span>` element.
 */
export const TimerSeparator = parts.Separator

/**
 * A button that acts on the run: `toggle` starts, pauses, resumes or restarts by status, and its
 * name follows. While its action does not apply it is `aria-disabled` and keeps focus.
 * Renders a `<button>` element.
 */
export const TimerTrigger = parts.Trigger

export const Timer = {
  Root: TimerRoot,
  Label: TimerLabel,
  Value: TimerValue,
  Segment: TimerSegment,
  SegmentLabel: TimerSegmentLabel,
  Separator: TimerSeparator,
  Trigger: TimerTrigger,
}
