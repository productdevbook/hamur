import { createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { Week } from '@hamur/ui-core'
import {
  getWeekPickerCalendarProps,
  getWeekPickerCloseLabel,
  getWeekPickerPopupAttrs,
  getWeekPickerTriggerAttrs,
  getWeekPickerValueLabel,
} from '@hamur/ui-dom/week-picker'
import type { PartProps } from '../internals/Element'
import { FieldRootContext, LabelableRootContext } from '../internals/field'
import { follow } from '../internals/picker'
import { invoke, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  selectWeekPickerModel,
  useWeekPickerInstance,
  weekPickerApi,
} from '../internals/week-picker'
import { createWeekCalendarRoot } from '../internals/week-calendar'
import { PopoverClose } from '../popover/PopoverClose'
import type { PopoverCloseProps, PopoverCloseState } from '../popover/PopoverClose'
import { PopoverPopup } from '../popover/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../popover/PopoverPopup'
import { PopoverPositioner } from '../popover/PopoverPositioner'
import type { PopoverPositionerProps, PopoverPositionerState } from '../popover/PopoverPositioner'
import { PopoverTrigger } from '../popover/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../popover/PopoverTrigger'
import type {
  WeekCalendarRootProps,
  WeekCalendarRootState,
} from '../week-calendar/WeekCalendarRoot'

const selectField = (state: { field: unknown }) => state.field
const selectLabelledBy = (state: { labelledBy: unknown }) => state.labelledBy

// ---------------------------------------------------------------------------------------------
// Trigger
// ---------------------------------------------------------------------------------------------

export interface WeekPickerTriggerState extends PopoverTriggerState {}

export interface WeekPickerTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

/**
 * A button that shows the chosen week and opens the popup. Inside a Field it is named by the
 * Field's label and its own text.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerTrigger(props: WeekPickerTriggerProps) {
  const instance = useWeekPickerInstance()
  const model = useSelect(instance, selectWeekPickerModel)
  const field = useSelect(instance, selectField)
  const labelledBy = useSelect(instance, selectLabelledBy)
  const attrs = createMemo(() => {
    model()
    field()
    labelledBy()
    return getWeekPickerTriggerAttrs(instance, {
      'aria-label': props['aria-label'],
      'aria-labelledby': props['aria-labelledby'],
      disabled: props.disabled,
    })
  })
  const part = merge(
    omit(follow(attrs), 'disabled'),
    omit(props, 'onFocus', 'onBlur', 'disabled'),
    {
      get disabled() {
        return attrs().disabled as boolean | undefined
      },
      get ref() {
        return [
          (element: HTMLElement | null) => weekPickerApi(instance).setTrigger(element),
          props.ref,
        ]
      },
      onFocus(event: FocusEvent) {
        invoke(
          untrack(() => props.onFocus),
          event,
        )
        weekPickerApi(instance).triggerFocus()
      },
      onBlur(event: FocusEvent) {
        invoke(
          untrack(() => props.onBlur),
          event,
        )
        weekPickerApi(instance).triggerBlur(event.relatedTarget as Element | null)
      },
    },
  ) as PopoverTriggerProps
  return <PopoverTrigger {...part} />
}

// ---------------------------------------------------------------------------------------------
// Value
// ---------------------------------------------------------------------------------------------

export interface WeekPickerValueState {
  /** Whether no week is chosen and the placeholder shows. */
  placeholder: boolean
}

export interface WeekPickerValueProps extends Omit<PartProps<WeekPickerValueState>, 'children'> {
  /** The text shown when no week is chosen. */
  placeholder?: JSX.Element
  /** The content, or a function of the chosen week (`null` when none). */
  children?: JSX.Element | ((week: Week | null) => JSX.Element) | undefined
  [attribute: string]: any
}

/**
 * The chosen week as text ("Week 46, Nov 8 – 14, 2026"), or the placeholder when none is chosen.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerValue(props: WeekPickerValueProps) {
  const instance = useWeekPickerInstance()
  const model = useSelect(instance, selectWeekPickerModel)
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      const current = model()
      // A function without parameters is an accessor of JSX, not a function of the week.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() => (child as (week: Week | null) => JSX.Element)(current.week))
      }
      if (child != null) {
        return child
      }
      return getWeekPickerValueLabel(current, props.placeholder) as JSX.Element
    },
  })
  return usePart(instance, 'value', part as UsePartProps, 'span')
}

// ---------------------------------------------------------------------------------------------
// Positioner
// ---------------------------------------------------------------------------------------------

export interface WeekPickerPositionerState extends PopoverPositionerState {}

export interface WeekPickerPositionerProps extends PopoverPositionerProps {}

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerPositioner(props: WeekPickerPositionerProps) {
  const part = merge(props, {
    get align() {
      return props.align ?? 'start'
    },
  }) as PopoverPositionerProps
  return <PopoverPositioner {...part} />
}

// ---------------------------------------------------------------------------------------------
// Popup
// ---------------------------------------------------------------------------------------------

export interface WeekPickerPopupState extends PopoverPopupState {}

export interface WeekPickerPopupProps extends PopoverPopupProps {}

/**
 * The dialog that holds the week calendar, named "Choose week" unless you name it. Focus moves to
 * the calendar's tab stop week when it opens and returns to the trigger when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerPopup(props: WeekPickerPopupProps) {
  const instance = useWeekPickerInstance()
  const model = useSelect(instance, selectWeekPickerModel)
  const attrs = createMemo(() => {
    model()
    return getWeekPickerPopupAttrs(instance, {
      'aria-label': props['aria-label'],
      'aria-labelledby': props['aria-labelledby'],
      initialFocus: props.initialFocus,
      finalFocus: props.finalFocus,
    })
  })
  const part = merge(
    {
      get 'aria-label'() {
        return attrs()['aria-label']
      },
    },
    omit(props, 'onFocusOut', 'initialFocus', 'finalFocus'),
    {
      get initialFocus() {
        return attrs().initialFocus
      },
      get finalFocus() {
        return attrs().finalFocus
      },
      onFocusOut(event: FocusEvent) {
        invoke(
          untrack(() => props.onFocusOut),
          event,
        )
        weekPickerApi(instance).popupBlur(
          event.currentTarget as Element,
          event.relatedTarget as Element | null,
        )
      },
    },
  ) as PopoverPopupProps
  return <PopoverPopup {...part} />
}

// ---------------------------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------------------------

export type WeekPickerCalendarState = WeekCalendarRootState

export interface WeekPickerCalendarProps extends PartProps<WeekCalendarRootState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * The calendar of the popup: a `WeekCalendar.Root` wired to the picker's value, limits, rule and
 * visible month. Compose it with the `WeekCalendar` parts. It takes no part in the Field: the
 * picker's root already submits and validates the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerCalendar(props: WeekPickerCalendarProps) {
  const instance = useWeekPickerInstance()
  const plain = useSelect(
    instance,
    (state, options) =>
      getWeekPickerCalendarProps(instance, false, [state, options]) as Record<string, unknown>,
  )
  const labelled = useSelect(
    instance,
    (state, options) =>
      getWeekPickerCalendarProps(instance, true, [state, options]) as Record<string, unknown>,
  )
  const picked = () =>
    props['aria-label'] != null || props['aria-labelledby'] != null ? labelled() : plain()
  const calendarProps = merge(
    {
      get 'aria-label'() {
        return picked()['aria-label']
      },
    },
    props,
    { renderHiddenInput: false },
    omit(follow(picked), 'aria-label'),
  ) as unknown as WeekCalendarRootProps

  return (
    <FieldRootContext value={null}>
      <LabelableRootContext value={null}>
        <CalendarHost props={calendarProps} />
      </LabelableRootContext>
    </FieldRootContext>
  )
}

function CalendarHost(host: { props: WeekCalendarRootProps }) {
  return untrack(() => createWeekCalendarRoot()(host.props as Record<string, unknown>))
}

// ---------------------------------------------------------------------------------------------
// Close
// ---------------------------------------------------------------------------------------------

export interface WeekPickerCloseState extends PopoverCloseState {}

export interface WeekPickerCloseProps extends PopoverCloseProps {}

/**
 * A button that closes the popup, named "Close" unless you name it.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerClose(props: WeekPickerCloseProps) {
  const model = useSelect(useWeekPickerInstance(), selectWeekPickerModel)
  const part = merge(
    {
      get 'aria-label'() {
        return getWeekPickerCloseLabel(model(), props as Record<string, any>)
      },
    },
    props,
  ) as PopoverCloseProps
  return <PopoverClose {...part} />
}
