'use client'
import * as React from 'react'
import { getWeekPickerCalendarProps } from '@hamur/ui-dom/week-picker'
import { WeekCalendarRoot } from '../../week-calendar/root/WeekCalendarRoot'
import type { WeekCalendarRootState } from '../../week-calendar/root/WeekCalendarRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
} from '../../internals/field-root-context/FieldRootContext'
import {
  DEFAULT_LABELABLE_CONTEXT,
  LabelableContext,
} from '../../internals/labelable-provider/LabelableContext'
import { useSelect } from '../../internals/primitive'
import {
  selectWeekPickerModel,
  useWeekPickerInstance,
} from '../../internals/week-picker/weekPicker'

/**
 * The calendar of the popup: a `WeekCalendar.Root` wired to the picker's value, limits, rule and
 * visible month. Compose it with the `WeekCalendar` parts. It takes no part in the Field: the
 * picker's root already submits and validates the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export const WeekPickerCalendar = React.forwardRef(function WeekPickerCalendar(
  componentProps: WeekPickerCalendar.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const instance = useWeekPickerInstance()
  useSelect(instance, selectWeekPickerModel)
  const named =
    (componentProps as any)['aria-label'] != null ||
    (componentProps as any)['aria-labelledby'] != null
  const { 'aria-label': label, ...picked } = getWeekPickerCalendarProps(instance, named)

  return (
    <FieldRootContext.Provider value={DEFAULT_FIELD_ROOT_CONTEXT}>
      <LabelableContext.Provider value={DEFAULT_LABELABLE_CONTEXT}>
        <WeekCalendarRoot
          aria-label={label as string | undefined}
          {...componentProps}
          ref={forwardedRef}
          renderHiddenInput={false}
          {...(picked as any)}
        />
      </LabelableContext.Provider>
    </FieldRootContext.Provider>
  )
})

export interface WeekPickerCalendarProps extends Omit<
  BaseUIComponentProps<'div', WeekCalendarRootState>,
  'value' | 'defaultValue'
> {}

export namespace WeekPickerCalendar {
  export type State = WeekCalendarRootState
  export type Props = WeekPickerCalendarProps
}
