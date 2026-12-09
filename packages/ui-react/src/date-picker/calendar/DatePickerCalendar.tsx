'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getPickerCalendarProps } from '@hamur/ui-dom/picker-primitive'
import { CalendarRootImpl } from '../../calendar/root/CalendarRootImpl'
import type { CalendarRootState } from '../../calendar/root/CalendarRootImpl'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
} from '../../internals/field-root-context/FieldRootContext'
import {
  DEFAULT_LABELABLE_CONTEXT,
  LabelableContext,
} from '../../internals/labelable-provider/LabelableContext'
import { memo, useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

const selectsOf = memo((instance: AnyInstance) => [
  (state: unknown, options: unknown) =>
    getPickerCalendarProps(instance, false, [state, options]) as Record<string, any>,
  (state: unknown, options: unknown) =>
    getPickerCalendarProps(instance, true, [state, options]) as Record<string, any>,
])

/**
 * The calendar of the popup: `Calendar.Root` (or `RangeCalendar.Root`) wired to the picker's value,
 * limits, locale and visible month. Compose it with the `Calendar` parts (`Calendar.PrevButton`,
 * `Calendar.Heading`, `Calendar.Grid` and the rest). It takes no part in the Field: the control
 * already submits and validates the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export const DatePickerCalendar = function DatePickerCalendar(
  componentProps: DatePickerCalendar.Props,
) {
  const instance = usePickerInstance()
  const named =
    (componentProps as any)['aria-label'] != null ||
    (componentProps as any)['aria-labelledby'] != null
  const { 'aria-label': ariaLabel, ...calendarProps } = useSelect(
    instance,
    selectsOf(instance)[named ? 1 : 0],
  )

  return (
    <FieldRootContext.Provider value={DEFAULT_FIELD_ROOT_CONTEXT}>
      <LabelableContext.Provider value={DEFAULT_LABELABLE_CONTEXT}>
        <CalendarRootImpl
          aria-label={ariaLabel}
          {...(componentProps as any)}
          {...(calendarProps as any)}
        />
      </LabelableContext.Provider>
    </FieldRootContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DatePickerCalendar.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DatePickerCalendarProps extends Omit<
  BaseUIComponentProps<'div', CalendarRootState>,
  'value' | 'defaultValue'
> {}

export namespace DatePickerCalendar {
  export type State = CalendarRootState
  export type Props = DatePickerCalendarProps
}
