import {
  DATE_PICKER_INITIAL_FOCUS_SELECTOR,
  getDatePickerPopupLabel,
  getDatePickerTriggerLabel,
  resolveDatePickerValueProp,
} from '@hamur/ui-core'
import type {
  CalendarUnit,
  DatePickerKind,
  DatePickerLabels,
  DatePickerValue,
  Props,
} from '@hamur/ui-core'
import { closest, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'

/**
 * The DOM glue DatePicker and DateRangePicker add to the Popover: where the popup was opened from,
 * the day it focuses, the element focus returns to, and the props of the trigger and the popup.
 * Open state, dismissal, focus management and positioning are the Popover store's; the control
 * registers itself in the store's `insideElements`, so a press on a segment is not an outside press.
 */

/** Where the popup was opened from. */
export interface DatePickerOrigin {
  from: 'trigger' | 'segment' | 'other'
  /** The segment that had focus (Alt+Down), to return to. */
  segment: HTMLElement | null
}

export const DEFAULT_DATE_PICKER_ORIGIN: DatePickerOrigin = { from: 'other', segment: null }

/** The origin of an open request made on `target`. */
export function getDatePickerOrigin(
  target: EventTarget | null,
  trigger: Element | null,
): DatePickerOrigin {
  const element = target as Element | null
  if (element && typeof element.nodeType === 'number') {
    const segment = closest(element, 'input[data-type]') as HTMLElement | null
    if (segment) {
      return { from: 'segment', segment }
    }
    if (trigger && contains(trigger, element)) {
      return { from: 'trigger', segment: null }
    }
  }
  return DEFAULT_DATE_PICKER_ORIGIN
}

/** The day the popup focuses: the calendar's tab stop. `null` before the calendar rendered. */
export function getDatePickerInitialFocus(popup: Element | null): HTMLElement | null {
  return popup?.querySelector<HTMLElement>(DATE_PICKER_INITIAL_FOCUS_SELECTOR) ?? null
}

/**
 * The element focus returns to on close: the segment the popup was opened from while it is still
 * in the document, else the trigger. `null` lets the Popover decide.
 */
export function getDatePickerFinalFocus(
  origin: DatePickerOrigin,
  trigger: HTMLElement | null,
): HTMLElement | null {
  if (origin.from === 'segment' && origin.segment?.isConnected) {
    return origin.segment
  }
  return trigger
}

export interface DatePickerTriggerPropsOptions {
  kind: DatePickerKind
  labels: DatePickerLabels
  locale: string
  value: DatePickerValue | undefined
  readOnly: boolean
  unit?: CalendarUnit | undefined
}

/** The props of the trigger: its name, and `aria-disabled` while the picker is read only. */
export function getDatePickerTriggerProps(options: DatePickerTriggerPropsOptions): Props {
  return {
    'aria-label': getDatePickerTriggerLabel(
      options.kind,
      options.labels,
      options.locale,
      options.value,
      options.unit,
    ),
    'aria-disabled': options.readOnly || undefined,
  }
}

/** The props of the popup: a named dialog. */
export function getDatePickerPopupProps(options: {
  kind: DatePickerKind
  labels: DatePickerLabels
  labelledBy: string | undefined
  ariaLabel: string | undefined
}): Props {
  return {
    'aria-label':
      options.labelledBy || options.ariaLabel
        ? options.ariaLabel
        : getDatePickerPopupLabel(options.kind, options.labels),
  }
}

const EXPECTED_PICKER_VALUES: Record<CalendarUnit, string> = {
  day: 'an ISO 8601 date such as "2026-11-07"',
  month: 'a month such as "2026-11"',
  year: 'a four-digit year such as "2026"',
}

/**
 * The development warning for a `value` or `defaultValue` that is not exactly the unit's form
 * (a full date for a month picker, `'26'` for a year picker, a range with such an end).
 */
export function checkDatePickerValue(options: {
  componentName: string
  kind: DatePickerKind
  unit: CalendarUnit
  prop: 'value' | 'defaultValue'
  value: unknown
  valid: boolean
  read: DatePickerValue
}) {
  if (process.env.NODE_ENV === 'production' || options.valid || options.value == null) {
    return
  }
  const { componentName, kind, unit, prop, value, read } = options
  const expected =
    kind === 'range'
      ? `a range whose ends are each ${EXPECTED_PICKER_VALUES[unit]}`
      : EXPECTED_PICKER_VALUES[unit]
  const received = typeof value === 'object' ? JSON.stringify(value) : `"${String(value)}"`
  warn(
    `${componentName}: \`${prop}\` must be ${expected}, received ${received}, ` +
      (read == null
        ? 'so the picker shows no value. '
        : `so it is read as ${JSON.stringify(read)}. `) +
      'Pass the value in that form.',
  )
}

/**
 * The development warning of a month or year picker's `value` (when given) or `defaultValue` that
 * is not exactly a value of its unit. Call it after mount and when either changes.
 */
export function checkDatePickerValueProps(options: {
  componentName: string
  kind: DatePickerKind
  unit: CalendarUnit
  value: unknown
  defaultValue: unknown
}) {
  const { componentName, kind, unit } = options
  if (unit === 'day') {
    return
  }
  const prop = options.value !== undefined ? 'value' : 'defaultValue'
  const value = options[prop]
  const read = resolveDatePickerValueProp(kind, unit, value)
  checkDatePickerValue({
    componentName,
    kind,
    unit,
    prop,
    value,
    valid: read.valid,
    read: read.value ?? null,
  })
}
