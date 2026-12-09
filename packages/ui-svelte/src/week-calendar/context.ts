import { getContext, setContext } from 'svelte'

/** The month of the Grid around a part. */
export interface WeekCalendarGridContext {
  readonly month: string
}
const gridKey = Symbol('WeekCalendarGrid')
export const setWeekCalendarGridContext = (context: WeekCalendarGridContext) =>
  setContext(gridKey, context)
export const useWeekCalendarGridContext = () =>
  getContext<WeekCalendarGridContext | undefined>(gridKey)

/** The first day of the Row around a part. */
export interface WeekCalendarRowContext {
  readonly value: string
}
const rowKey = Symbol('WeekCalendarRow')
export const setWeekCalendarRowContext = (context: WeekCalendarRowContext) =>
  setContext(rowKey, context)
export const useWeekCalendarRowContext = () =>
  getContext<WeekCalendarRowContext | undefined>(rowKey)

/** The date of the Cell around a Day. */
export interface WeekCalendarCellContext {
  readonly date: string
}
const cellKey = Symbol('WeekCalendarCell')
export const setWeekCalendarCellContext = (context: WeekCalendarCellContext) =>
  setContext(cellKey, context)

export function useWeekCalendarCellContext() {
  const context = getContext<WeekCalendarCellContext | undefined>(cellKey)
  if (context === undefined) {
    throw new Error(
      'Base UI: WeekCalendarCellContext is missing. WeekCalendar.Day must be placed within <WeekCalendar.Cell>.',
    )
  }
  return context
}

const pickerKey = Symbol('WeekPickerCalendar')

/** The WeekPicker's Calendar renders no hidden input: the picker's is the Field's. */
export const setWeekPickerCalendarContext = () => setContext(pickerKey, true)
export const isInWeekPickerCalendar = () => getContext<boolean | undefined>(pickerKey) === true
