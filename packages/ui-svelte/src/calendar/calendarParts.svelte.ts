import { untrack } from 'svelte'
import type { CalendarUnit } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  CalendarFieldLink,
  calendarModel,
  getCalendarDayLabel,
  getCalendarGridData,
  getCalendarHeadingLabel,
  getCalendarPeriodLabel,
  getCalendarWeekdayLabel,
  isCalendarViewShown,
} from '@hamur/ui-dom/calendar-primitive'
import { resolveCalendarCellUnit } from '@hamur/ui-dom/calendar'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { provideInstance, useInstance, useSelect } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'
import {
  setCalendarCellContext,
  setCalendarGridContext,
  setCalendarLabel,
  useCalendarCellContext,
  useCalendarGridContext,
  useOptionalCalendarCellContext,
} from './context'

type Props = Record<string | symbol, any>

/** The name the six Roots provide their instance under: the parts they share look it up. */
const FAMILY = 'calendar'

const MISSING =
  'Base UI: CalendarRootContext is missing. Calendar parts must be placed within <Calendar.Root>, <RangeCalendar.Root>, <MonthCalendar.Root>, <MonthRangeCalendar.Root>, <YearCalendar.Root> or <YearRangeCalendar.Root>.'

/** The instance of the calendar the part is placed in, or the error a part outside a Root throws. */
export function useCalendarInstance() {
  const instance = useInstance(FAMILY)
  if (!instance) throw new Error(MISSING)
  return instance
}

export const selectCalendarModel = (state: unknown, options: unknown) =>
  calendarModel(state, options)

const useModel = () => useSelect(useCalendarInstance(), selectCalendarModel)

/**
 * The options the Root fills from its context and its attributes (the primitive's `internal`
 * ones). A `value` the author controls without `onValueChange` is told to the instance, which does
 * not see the author's callback; the picker's calendar names its warnings after the picker.
 */
export function useCalendarRootOptions(uid: string, authored: () => Props, rest: () => Props) {
  useIdScope(uid)
  const direction = useDirection()
  const controlled = untrack(() => authored().value !== undefined)
  return () => ({
    direction: direction.value,
    valueWithoutHandler: controlled && authored().onValueChange === undefined,
    componentName: rest().componentName,
  })
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit. It
 * provides the instance to the parts the six calendars share, and keeps `inputRef` and the
 * picker's `componentName` off the group's element.
 */
export function useCalendarRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  provideInstance(instance, FAMILY)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new CalendarFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const revision = useView(instance, (view) => view.state.revision)
  const input = $derived({
    id: (restProps().id as string | undefined) ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as GroupFieldInput)
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, revision.value, options(), labelable.labelId, input]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
  return () => {
    const { inputRef: _inputRef, componentName: _componentName, ...rest } = restProps()
    return rest
  }
}

/** A part that has nothing of its own beside the instance. */
export function useCalendarPart(slotProps: () => Props, rest: () => Props) {
  useCalendarInstance()
  return { slot: slotProps, rest }
}

export function useCalendarHeading(slotProps: () => Props, rest: () => Props, uid: string) {
  const model = useModel()
  setCalendarLabel(() => getCalendarHeadingLabel(model.value, slotProps().offset ?? 0))
  return { slot: () => ({ key: uid, ...slotProps() }), rest }
}

const gridHook =
  (unit: CalendarUnit) => (slotProps: () => Props, rest: () => Props, uid: string) => {
    const model = useModel()
    const month = $derived(
      unit === 'day' && isCalendarViewShown(model.value, 'day')
        ? getCalendarGridData(model.value, slotProps().offset ?? 0).month
        : '',
    )
    setCalendarGridContext({
      unit,
      get month() {
        return month
      },
    })
    return { slot: () => ({ key: uid, ...slotProps() }), rest }
  }
export const useCalendarGrid = gridHook('day')
export const useCalendarMonthGrid = gridHook('month')
export const useCalendarYearGrid = gridHook('year')

export function useCalendarHeaderCell(slotProps: () => Props, rest: () => Props, uid: string) {
  const model = useModel()
  setCalendarLabel(() => getCalendarWeekdayLabel(model.value, slotProps().weekday))
  return { slot: () => ({ key: uid, ...slotProps() }), rest }
}

export function useCalendarCell(slotProps: () => Props, rest: () => Props, uid: string) {
  useCalendarInstance()
  const grid = useCalendarGridContext()
  const resolved = $derived(resolveCalendarCellUnit(slotProps(), grid.unit, undefined, false))
  setCalendarCellContext({
    get date() {
      return resolved?.value ?? ''
    },
    get unit() {
      return resolved?.unit ?? grid.unit
    },
  })
  return {
    slot: () => ({ ...slotProps(), key: uid, gridUnit: grid.unit, gridMonth: grid.month }),
    rest,
  }
}

export function useCalendarDay(_: () => Props, rest: () => Props, uid: string) {
  const model = useModel()
  const grid = useCalendarGridContext()
  const cell = useCalendarCellContext()
  setCalendarLabel(() => getCalendarDayLabel(model.value, cell.date))
  return { slot: () => ({ key: uid, date: cell.date, gridMonth: grid.month }), rest }
}

const periodHook = (unit: 'month' | 'year') => (_: () => Props, rest: () => Props, uid: string) => {
  const model = useModel()
  const cell = useOptionalCalendarCellContext()
  setCalendarLabel(
    () =>
      getCalendarPeriodLabel(model.value, cell && { unit: cell.unit, value: cell.date }, unit) ??
      '',
  )
  return { slot: () => ({ key: uid, cellUnit: cell?.unit, cellValue: cell?.date }), rest }
}
export const useCalendarMonth = periodHook('month')
export const useCalendarYear = periodHook('year')
