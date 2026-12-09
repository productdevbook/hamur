'use client'
import type * as React from 'react'
import type {
  DateString,
  MonthString,
  Week,
  WeekCalendarLabels,
  WeekRuleName,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { WeekCalendarRootPart } from '../../internals/week-calendar/weekCalendar'

/**
 * Groups all parts of a calendar in which a week is the thing chosen. The value is the week's
 * first day as an ISO 8601 string such as `'2026-11-08'`; any day is read as the first day of its
 * week.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarRoot = function WeekCalendarRoot(
  componentProps: WeekCalendarRoot.Props & { renderHiddenInput?: boolean | undefined },
) {
  return <WeekCalendarRootPart {...componentProps} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface WeekCalendarRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the selection.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a week before submitting a form.
   */
  required: boolean
  /**
   * Whether no week is selected.
   */
  empty: boolean
}

export type WeekCalendarRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type WeekCalendarRootChangeEventDetails =
  BaseUIChangeEventDetails<WeekCalendarRootChangeEventReason> & {
    /**
     * The week of the new value, `null` when the selection is cleared.
     */
    week: Week | null
  }

export type WeekCalendarRootVisibleMonthChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type WeekCalendarRootVisibleMonthChangeEventDetails =
  BaseUIChangeEventDetails<WeekCalendarRootVisibleMonthChangeEventReason>

export interface WeekCalendarRootSharedProps {
  /**
   * The earliest first day of a week that can be focused or chosen (`'2026-11-09'`).
   */
  min?: DateString | undefined
  /**
   * The latest first day of a week that can be focused or chosen.
   */
  max?: DateString | undefined
  /**
   * Whether a week is disabled: navigation skips it and it cannot be chosen.
   */
  isWeekDisabled?: ((week: Week) => boolean) | undefined
  /**
   * Whether a week can be focused but not chosen.
   */
  isWeekUnavailable?: ((week: Week) => boolean) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the selection. Navigation still works.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a week before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted. The value is the week's first day.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * The BCP 47 locale of the names, the digits and the week rule.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The week rule: the locale's, or ISO 8601's (weeks start on Monday, and week 1 holds the
   * year's first Thursday).
   * @default 'locale'
   */
  weekRule?: WeekRuleName | undefined
  /**
   * The first day of the week, 0 (Sunday) to 6 (Saturday). Replaces the rule's.
   */
  firstDayOfWeek?: number | undefined
  /**
   * The days, 1 to 7, the first week of a year has in that year. Replaces the rule's.
   */
  minimalDays?: number | undefined
  /**
   * The visible month (`'2026-11'` or a date). Use when controlled.
   */
  visibleMonth?: MonthString | DateString | null | undefined
  /**
   * Event handler called when the visible month changes.
   */
  onVisibleMonthChange?:
    | ((month: MonthString, eventDetails: WeekCalendarRootVisibleMonthChangeEventDetails) => void)
    | undefined
  /**
   * Whether every month shows six weeks.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /**
   * The date of today (`'2026-11-11'`). Read from the clock after the first render when missing.
   */
  today?: DateString | undefined
  /**
   * The time zone that decides what today is, when `today` is not given.
   */
  timeZone?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export interface WeekCalendarRootProps
  extends
    WeekCalendarRootSharedProps,
    Omit<BaseUIComponentProps<'div', WeekCalendarRootState>, 'value' | 'defaultValue'> {
  /**
   * The selected week's first day, `null` for none. Any day is read as the first day of its week.
   * Use when controlled.
   */
  value?: DateString | null | undefined
  /**
   * The selected week when initially rendered. Use when uncontrolled.
   */
  defaultValue?: DateString | null | undefined
  /**
   * Event handler called when the selection changes, with the week's first day, or `null` when
   * the selected week is chosen again, unless `disallowEmptySelection`.
   */
  onValueChange?:
    | ((value: DateString | null, eventDetails: WeekCalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * The first visible month when initially rendered. The month of the selected week's first day,
   * else of today.
   */
  defaultVisibleMonth?: MonthString | DateString | undefined
  /**
   * The first day of the week that holds focus. When it changes while focus is inside the
   * calendar, focus moves to it.
   */
  highlightedWeek?: DateString | null | undefined
  /**
   * Event handler called when the focused week changes, with its first day. `null` when focus
   * leaves the calendar.
   */
  onHighlightChange?: ((start: DateString | null) => void) | undefined
  /**
   * Whether the selected week cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * The texts the calendar adds: the button labels, the week names and the status messages.
   */
  labels?: Partial<WeekCalendarLabels> | undefined
}

export namespace WeekCalendarRoot {
  export type State = WeekCalendarRootState
  export type Props = WeekCalendarRootProps
  export type ChangeEventReason = WeekCalendarRootChangeEventReason
  export type ChangeEventDetails = WeekCalendarRootChangeEventDetails
  export type VisibleMonthChangeEventReason = WeekCalendarRootVisibleMonthChangeEventReason
  export type VisibleMonthChangeEventDetails = WeekCalendarRootVisibleMonthChangeEventDetails
}
