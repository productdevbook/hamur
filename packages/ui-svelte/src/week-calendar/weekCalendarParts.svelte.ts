import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  WeekCalendarFieldLink,
  getWeekCalendarGridData,
  getWeekCalendarHeadingLabel,
  getWeekCalendarWeekNumberLabel,
  getWeekCalendarWeekdayLabel,
  getWeekCalendarDayLabel,
  weekCalendarModel,
} from '@hamur/ui-dom/week-calendar'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { setCalendarLabel } from '../calendar/context'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'
import {
  setWeekCalendarCellContext,
  setWeekCalendarGridContext,
  setWeekCalendarRowContext,
  useWeekCalendarCellContext,
  useWeekCalendarGridContext,
  useWeekCalendarRowContext,
} from './context'

type Props = Record<string | symbol, any>

const FAMILY = 'week-calendar'

const MISSING =
  'Base UI: WeekCalendarRootContext is missing. WeekCalendar parts must be placed within <WeekCalendar.Root> or <WeekPicker.Calendar>.'

/** The instance of the calendar the part is placed in, or the error a part outside a Root throws. */
export function useWeekCalendarInstance() {
  const instance = useInstance(FAMILY)
  if (!instance) throw new Error(MISSING)
  return instance
}

export const selectWeekCalendarModel = (state: unknown, options: unknown) =>
  weekCalendarModel(state, options)

const useModel = () => useSelect(useWeekCalendarInstance(), selectWeekCalendarModel)

/** The options the Root fills from its context (the primitive's `internal` ones). */
export function useWeekCalendarRootOptions(uid: string, _rest: () => Props) {
  useIdScope(uid)
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit. It keeps
 * `inputRef` off the group's element.
 */
export function useWeekCalendarRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new WeekCalendarFieldLink(instance)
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
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
  return () => {
    const { inputRef: _inputRef, ...rest } = restProps()
    return rest
  }
}

export function useWeekCalendarHeading(slotProps: () => Props, rest: () => Props) {
  const model = useModel()
  setCalendarLabel(() => getWeekCalendarHeadingLabel(model.value))
  return { slot: slotProps, rest }
}

export function useWeekCalendarGrid(slotProps: () => Props, rest: () => Props) {
  const model = useModel()
  const month = $derived(getWeekCalendarGridData(model.value).month)
  setWeekCalendarGridContext({
    get month() {
      return month
    },
  })
  return { slot: slotProps, rest }
}

export function useWeekCalendarHeaderCell(slotProps: () => Props, rest: () => Props, uid: string) {
  const model = useModel()
  setCalendarLabel(() => getWeekCalendarWeekdayLabel(model.value, slotProps().weekday))
  return { slot: () => ({ key: uid, ...slotProps() }), rest }
}

export function useWeekCalendarRow(slotProps: () => Props, rest: () => Props, uid: string) {
  useWeekCalendarInstance()
  const grid = useWeekCalendarGridContext()
  setWeekCalendarRowContext({
    get value() {
      return slotProps().value
    },
  })
  return { slot: () => ({ ...slotProps(), key: uid, gridMonth: grid?.month }), rest }
}

export function useWeekCalendarWeekNumber(_: () => Props, rest: () => Props, uid: string) {
  const model = useModel()
  const row = useWeekCalendarRowContext()
  setCalendarLabel(() => String(getWeekCalendarWeekNumberLabel(model.value, row?.value) ?? ''))
  return { slot: () => ({ key: uid, rowValue: row?.value as string }), rest }
}

export function useWeekCalendarCell(slotProps: () => Props, rest: () => Props, uid: string) {
  useWeekCalendarInstance()
  const grid = useWeekCalendarGridContext()
  const row = useWeekCalendarRowContext()
  setWeekCalendarCellContext({
    get date() {
      return slotProps().date
    },
  })
  return {
    slot: () => ({ ...slotProps(), key: uid, gridMonth: grid?.month, rowValue: row?.value }),
    rest,
  }
}

export function useWeekCalendarDay(_: () => Props, rest: () => Props, uid: string) {
  const model = useModel()
  const grid = useWeekCalendarGridContext()
  const row = useWeekCalendarRowContext()
  const cell = useWeekCalendarCellContext()
  setCalendarLabel(() => getWeekCalendarDayLabel(model.value, cell.date))
  return {
    slot: () => ({ key: uid, date: cell.date, gridMonth: grid?.month, rowValue: row?.value }),
    rest,
  }
}
