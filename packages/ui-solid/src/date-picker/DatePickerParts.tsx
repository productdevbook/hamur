import { createMemo, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { DatePickerUnitPreset } from '@hamur/ui-core'
import {
  getPickerAnchor,
  getPickerCalendarProps,
  getPickerFieldKind,
  getPickerFieldProps,
  getPickerPopupProps,
  getPickerTriggerProps,
} from '@hamur/ui-dom/picker-primitive'
import type { PartProps } from '../internals/Element'
import { FieldRootContext, LabelableRootContext } from '../internals/field'
import { follow, pickerApi, selectPickerModel, usePickerInstance } from '../internals/picker'
import { invoke, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CalendarRootImpl } from '../calendar/CalendarRoot'
import type { CalendarRootImplProps, CalendarRootState } from '../calendar/CalendarRoot'
import { DateFieldRootImpl } from '../date-field/DateFieldRoot'
import type { DateFieldRootImplProps, DateFieldRootState } from '../date-field/DateFieldRoot'
import { PopoverPopup } from '../popover/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../popover/PopoverPopup'
import { PopoverPositioner } from '../popover/PopoverPositioner'
import type { PopoverPositionerProps, PopoverPositionerState } from '../popover/PopoverPositioner'
import { PopoverTrigger } from '../popover/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../popover/PopoverTrigger'

// ---------------------------------------------------------------------------------------------
// Control
// ---------------------------------------------------------------------------------------------

export type DatePickerControlState = DateFieldRootState

export interface DatePickerControlProps extends PartProps<DateFieldRootState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * The group that holds the field and the trigger, and the element the popup is anchored to. It is
 * the field's root: it is named by the Field label, shows the Field's validity, and counts the
 * popup as inside it, so moving focus into the calendar neither touches nor validates the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerControl(props: DatePickerControlProps) {
  const instance = usePickerInstance()
  const field = follow(
    useSelect(
      instance,
      (state, options) =>
        getPickerFieldProps(instance, undefined, [state, options]) as Record<string, unknown>,
    ),
  )
  const part = merge(omit(props, 'onKeyDown'), omit(field, 'kind'), {
    get ref() {
      return [(element: HTMLElement | null) => pickerApi(instance).setControl(element), props.ref]
    },
    onKeyDown(event: KeyboardEvent) {
      invoke(
        untrack(() => props.onKeyDown),
        event,
      )
      pickerApi(instance).controlKeyDown(event)
    },
  }) as unknown as DateFieldRootImplProps
  return DateFieldRootImpl(part, getPickerFieldKind(instance))
}

// ---------------------------------------------------------------------------------------------
// Trigger
// ---------------------------------------------------------------------------------------------

export interface DatePickerTriggerState extends PopoverTriggerState {}

export interface DatePickerTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

/**
 * A button that opens the popup. It is named "Choose date", or "Change date, Saturday, November 7,
 * 2026" once a date is chosen. It sits inside the control.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerTrigger(props: DatePickerTriggerProps) {
  const instance = usePickerInstance()
  const model = useSelect(instance, selectPickerModel)
  const trigger = createMemo(() => {
    model()
    return getPickerTriggerProps(instance, props.disabled) as Record<string, any>
  })
  const part = merge(
    {
      get 'aria-label'() {
        return trigger()['aria-label']
      },
      get 'aria-disabled'() {
        return trigger()['aria-disabled']
      },
    },
    props,
    {
      get disabled() {
        return trigger().disabled
      },
      get ref() {
        return [(element: HTMLElement | null) => pickerApi(instance).setTrigger(element), props.ref]
      },
    },
  ) as PopoverTriggerProps
  return <PopoverTrigger {...part} />
}

// ---------------------------------------------------------------------------------------------
// Positioner
// ---------------------------------------------------------------------------------------------

export interface DatePickerPositionerState extends PopoverPositionerState {}

export interface DatePickerPositionerProps extends PopoverPositionerProps {}

/**
 * Positions the popup against the control (the field and the trigger together).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerPositioner(props: DatePickerPositionerProps) {
  const control = useSelect(usePickerInstance(), getPickerAnchor)
  const part = merge(props, {
    get anchor() {
      return props.anchor ?? control() ?? undefined
    },
    get align() {
      return props.align ?? 'start'
    },
  }) as PopoverPositionerProps
  return <PopoverPositioner {...part} />
}

// ---------------------------------------------------------------------------------------------
// Popup
// ---------------------------------------------------------------------------------------------

export interface DatePickerPopupState extends PopoverPopupState {}

export interface DatePickerPopupProps extends PopoverPopupProps {}

/**
 * The dialog that holds the calendar and the presets. It is named "Choose date" unless you name
 * it. Focus moves to the highlighted day when it opens, and returns to the trigger (or to the
 * segment Alt+Down was pressed on) when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerPopup(props: DatePickerPopupProps) {
  const instance = usePickerInstance()
  const model = useSelect(instance, selectPickerModel)
  const popup = createMemo(() => {
    model()
    return getPickerPopupProps(instance, {
      'aria-label': props['aria-label'],
      'aria-labelledby': props['aria-labelledby'],
      initialFocus: props.initialFocus,
      finalFocus: props.finalFocus,
    })
  })
  const part = merge(
    {
      get 'aria-label'() {
        return popup()['aria-label']
      },
    },
    omit(props, 'onKeyDown', 'initialFocus', 'finalFocus'),
    {
      get initialFocus() {
        return popup().initialFocus
      },
      get finalFocus() {
        return popup().finalFocus
      },
      onKeyDown(event: KeyboardEvent) {
        invoke(
          untrack(() => props.onKeyDown),
          event,
        )
        pickerApi(instance).popupKeyDown(event)
      },
    },
  ) as PopoverPopupProps
  return <PopoverPopup {...part} />
}

// ---------------------------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------------------------

export type DatePickerCalendarState = CalendarRootState

export interface DatePickerCalendarProps extends PartProps<CalendarRootState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * The calendar of the popup: `Calendar.Root` (or `RangeCalendar.Root`) wired to the picker's
 * value, limits, locale and visible month. Compose it with the `Calendar` parts
 * (`Calendar.PrevButton`, `Calendar.Heading`, `Calendar.Grid` and the rest). It takes no part in
 * the Field: the control already submits and validates the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerCalendar(props: DatePickerCalendarProps) {
  const instance = usePickerInstance()
  const plain = useSelect(
    instance,
    (state, options) =>
      getPickerCalendarProps(instance, false, [state, options]) as Record<string, unknown>,
  )
  const labelled = useSelect(
    instance,
    (state, options) =>
      getPickerCalendarProps(instance, true, [state, options]) as Record<string, unknown>,
  )
  const picked = () =>
    props['aria-label'] != null || props['aria-labelledby'] != null ? labelled() : plain()
  const first = untrack(picked)
  const forwarded = follow(picked)
  const calendarProps = merge(
    {
      get 'aria-label'() {
        return picked()['aria-label']
      },
    },
    props,
    omit(forwarded, 'aria-label', 'mode', 'unit', 'componentName'),
  ) as unknown as CalendarRootImplProps
  const mode = first.mode as 'single' | 'range'

  // The calendar registers nothing in the Field and is not named by its label.
  return (
    <FieldRootContext value={null}>
      <LabelableRootContext value={null}>
        <CalendarHost
          props={calendarProps}
          mode={mode}
          unit={(first.unit as 'month' | 'year' | undefined) ?? 'day'}
          name={first.componentName as string | undefined}
        />
      </LabelableRootContext>
    </FieldRootContext>
  )
}

function CalendarHost(host: {
  props: CalendarRootImplProps
  mode: 'single' | 'range'
  unit: 'day' | 'month' | 'year'
  name: string | undefined
}) {
  return untrack(() =>
    CalendarRootImpl(host.props, () => host.mode, {
      unit: host.unit,
      componentName: host.name,
    }),
  )
}

// ---------------------------------------------------------------------------------------------
// Preset
// ---------------------------------------------------------------------------------------------

export interface DatePickerPresetState {
  /** Whether the preset equals the current value. */
  selected: boolean
  /** Whether the preset is disabled. */
  disabled: boolean
}

export interface DatePickerPresetProps extends PartProps<DatePickerPresetState> {
  /**
   * The value the preset sets, in the picker's unit: a date (`'2026-11-07'`), a month (`'2026-11'`)
   * or a year (`'2026'`), a range of that unit (`{ start, end }`), or a function of today, which it
   * receives in that unit, that returns one. A function preset is disabled until today is known.
   */
  value: DatePickerUnitPreset
  /**
   * Whether the preset is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that sets the value to a date or a range, such as "Last 7 days". The value can be a
 * function of today, which the picker reads from the clock after mount (or from `today`). It
 * closes the popup like a day does.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerPreset(props: DatePickerPresetProps) {
  return usePart(
    usePickerInstance(),
    'preset',
    merge(props, { partKey: createUniqueId() }) as UsePartProps,
    'button',
  )
}
