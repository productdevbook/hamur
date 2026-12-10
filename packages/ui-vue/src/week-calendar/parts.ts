/**
 * WeekCalendar in Vue: the Root's capability (its Field side, the status inside it and the hidden
 * input after it) and the parts, which read the instance of the Root they are placed in.
 */
import { createTextVNode, inject, onMounted, onUpdated, provide, watch } from 'vue'
import type { InjectionKey, PropType, VNode } from 'vue'
import type {
  ChangeEventDetails,
  FieldRootState,
  Week,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCellPartState,
  WeekRowPartState,
} from '@hamur/ui-core'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  WeekCalendarFieldLink,
  getWeekCalendarDayLabel,
  getWeekCalendarGridData,
  getWeekCalendarHeadingLabel,
  getWeekCalendarWeekNumberLabel,
  getWeekCalendarWeekdayLabel,
  weekCalendarModel,
  weekCalendarPrimitive,
  weekCalendarStatus,
  weekCalendarTags,
} from '@hamur/ui-dom/week-calendar'
import { calendarSection, keyed, sectionLife, stateSlot } from '../calendar-primitive'
import { useDirection } from '../direction'
import {
  useBaseUiId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useLabelableContext,
} from '../internals'
import {
  createParts,
  modelChange,
  useOption,
  usePart,
  useSelect,
  withoutModels,
} from '../primitive'
import type { Parts, PartLife, RootCapability } from '../primitive'
import { toFieldLike, toLabelableLike, useHiddenInput } from '../primitive-form'
import type { InputRef } from '../primitive-form'

export interface WeekCalendarRootState extends FieldRootState {
  readOnly: boolean
  required: boolean
  empty: boolean
}

export interface WeekCalendarRowState extends WeekRowPartState {}
export interface WeekCalendarWeekNumberState extends WeekRowPartState {}
export interface WeekCalendarCellState extends WeekCellPartState {}
export interface WeekCalendarDayState extends WeekCellPartState {}
export interface WeekCalendarGridState {
  month: string
}
export interface WeekCalendarNavButtonState {
  disabled: boolean
}

export type WeekCalendarRootChangeEventReason = 'pointer' | 'keyboard'

export type WeekCalendarRootChangeEventDetails =
  ChangeEventDetails<WeekCalendarRootChangeEventReason> & {
    week: Week | null
  }

export type WeekCalendarRootVisibleMonthChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export const WeekCalendarHiddenInputKey: InjectionKey<boolean> = Symbol('WeekCalendarHiddenInput')

export const WeekCalendarRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  empty: 'data-empty',
} as const

export const WeekCalendarRowDataAttributes = {
  selected: 'data-selected',
  current: 'data-current',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  highlighted: 'data-highlighted',
  value: 'data-value',
  week: 'data-week',
  weekYear: 'data-week-year',
} as const

export const WeekCalendarWeekNumberDataAttributes = {
  selected: 'data-selected',
  current: 'data-current',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
} as const

export const WeekCalendarCellDataAttributes = {
  today: 'data-today',
  outsideMonth: 'data-outside-month',
  weekend: 'data-weekend',
  value: 'data-value',
  selected: 'data-selected',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
} as const

export const WeekCalendarDayDataAttributes = WeekCalendarCellDataAttributes

const OUTSIDE =
  'Base UI: WeekCalendarRootContext is missing. WeekCalendar parts must be placed within <WeekCalendar.Root> or <WeekPicker.Calendar>.'

const GridKey: InjectionKey<{ readonly month: string }> = Symbol('WeekCalendarGrid')
const RowKey: InjectionKey<{ readonly value: string | undefined }> = Symbol('WeekCalendarRow')
const CellKey: InjectionKey<{ readonly date: string }> = Symbol('WeekCalendarCell')

const selectValue = (state: { value: unknown }) => state.value
const selectModel = (state: unknown, options: unknown) => weekCalendarModel(state, options)
const selectStatus = (state: unknown, options: unknown) => weekCalendarStatus(state, options)

const text = (value: string | null | undefined) =>
  (value == null ? [] : [createTextVNode(value)]) as unknown as VNode[]

/** What the WeekCalendar's Root takes besides its primitive's options. */
export interface WeekCalendarRootExtra {
  /** A ref to access the hidden input element. */
  inputRef?: InputRef | undefined
}

/**
 * The Root of a week calendar: it is its Field's control (`WeekCalendarFieldLink`), provides its
 * instance to the parts, and renders the status as its last child and the hidden input after its
 * element (a WeekPicker's Calendar renders none).
 */
export const weekCalendarRoot: RootCapability<WeekCalendarRootExtra> = {
  props: { inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined } },
  outside: OUTSIDE,
  before(props, attrs) {
    const direction = useDirection()
    const onVisibleMonthChange = modelChange(props, attrs, 'visibleMonth')
    return () => ({ direction: direction.value, onVisibleMonthChange })
  },
  setup(instance, props, attrs, expose) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = toLabelableLike(useLabelableContext())
    const fieldset = useFieldsetContext()
    const renderHiddenInput = inject(WeekCalendarHiddenInputKey, true)
    provide(WeekCalendarHiddenInputKey, true)
    const link = new WeekCalendarFieldLink(instance)
    const generated = useBaseUiId()
    const value = useSelect(instance, selectValue)
    const input = () =>
      ({
        id: (attrs.id as string | undefined) ?? generated.value,
        field: toFieldLike(field),
        form,
        labelable,
        scope: undefined,
        legendId: fieldset?.legendId.value,
      }) as unknown as GroupFieldInput
    let latest: GroupFieldInput | undefined
    const sync = () => latest && link.sync(latest)
    onMounted(sync)
    onUpdated(sync)
    watch(
      () => props.disabled || field.disabled.value,
      (disabled) => disabled && latest && link.sync(input()),
      { flush: 'pre' },
    )
    const hiddenInput = useHiddenInput(
      instance,
      field.validation,
      () => props.inputRef as InputRef | undefined,
      'hiddenInput',
      true,
    )
    const status = usePart(instance, 'status', 'span')
    const statusText = useOption(instance, selectStatus)
    let root: HTMLElement | null = null
    expose({
      get $el() {
        return root
      },
    })
    return {
      attrs(rest) {
        void value.value
        latest = input()
        link.write(latest)
        return withoutModels(rest, ['visibleMonth'])
      },
      element(element) {
        root = (element as HTMLElement | undefined) ?? null
      },
      end: () => [status({}, {}, () => text(statusText.value)) as VNode],
      after: () => (renderHiddenInput ? [hiddenInput({}, {})] : []),
    }
  },
}

const navLife: PartLife = () => ({ children: stateSlot as never })

const headingLife: PartLife = (instance) => {
  const model = useOption(instance, selectModel)
  return { children: (slot) => slot ?? (() => text(getWeekCalendarHeadingLabel(model.value))) }
}

const gridLife: PartLife<{}, { default?: (grid: WeekCalendarGridData) => VNode[] }> = (
  instance,
) => {
  const model = useOption(instance, selectModel)
  provide(GridKey, {
    get month() {
      return getWeekCalendarGridData(model.value).month
    },
  })
  return {
    children: (slot) => slot && (() => (slot as any)(getWeekCalendarGridData(model.value))),
  }
}

const headerCellLife: PartLife = (instance, props) => {
  const model = useOption(instance, selectModel)
  return {
    props: keyed(props),
    children: (slot) =>
      slot ?? (() => text(getWeekCalendarWeekdayLabel(model.value, props.weekday as number))),
  }
}

/** A part below a Row, a Cell or a Grid reads what they provide as internal props. */
const placed = (
  props: Record<string, unknown>,
  read: Record<string, () => unknown>,
  key = keyed(props),
) =>
  new Proxy(key, {
    get: (target, name, receiver) =>
      typeof name === 'string' && name in read ? read[name]() : Reflect.get(target, name, receiver),
  })

const rowLife: PartLife = (_instance, props) => {
  const grid = inject(GridKey, undefined)
  provide(RowKey, {
    get value() {
      return props.value as string | undefined
    },
  })
  return { props: placed(props, { gridMonth: () => grid?.month }), children: stateSlot as never }
}

const weekNumberLife: PartLife = (instance, props) => {
  const model = useOption(instance, selectModel)
  const row = inject(RowKey, undefined)
  return {
    props: placed(props, { rowValue: () => row?.value }),
    children: (slot) =>
      slot
        ? (stateSlot(slot) as never)
        : () => text(getWeekCalendarWeekNumberLabel(model.value, row?.value)),
  }
}

const cellLife: PartLife = (_instance, props) => {
  const grid = inject(GridKey, undefined)
  const row = inject(RowKey, undefined)
  provide(CellKey, {
    get date() {
      return props.date as string
    },
  })
  return {
    props: placed(props, { gridMonth: () => grid?.month, rowValue: () => row?.value }),
    children: stateSlot as never,
  }
}

const dayLife: PartLife = (instance, props) => {
  const model = useOption(instance, selectModel)
  const grid = inject(GridKey, undefined)
  const row = inject(RowKey, undefined)
  const cell = inject(CellKey, undefined)
  if (!cell) {
    throw new Error(
      'Base UI: WeekCalendarCellContext is missing. WeekCalendar.Day must be placed within <WeekCalendar.Cell>.',
    )
  }
  return {
    props: placed(props, {
      date: () => cell.date,
      gridMonth: () => grid?.month,
      rowValue: () => row?.value,
    }),
    children: (slot) =>
      slot
        ? (stateSlot(slot) as never)
        : () => text(getWeekCalendarDayLabel(model.value, cell.date)),
  }
}

const weekCalendarLives = {
  prevButton: navLife,
  nextButton: navLife,
  heading: headingLife,
  grid: gridLife,
  gridHeader: sectionLife,
  gridBody: sectionLife,
  gridRow: sectionLife,
  headerCell: headerCellLife,
  row: rowLife,
  weekNumber: weekNumberLife,
  cell: cellLife,
  day: dayLife,
}

/** The parts of a WeekCalendar, written out so that a declaration file names them. */
export type WeekCalendarParts = Parts<
  typeof weekCalendarPrimitive,
  Omit<typeof weekCalendarTags, 'hiddenInput' | 'status'>,
  WeekCalendarRootExtra,
  typeof weekCalendarLives
>

export const weekCalendarParts: WeekCalendarParts = createParts(
  weekCalendarPrimitive,
  {
    root: weekCalendarTags.root,
    prevButton: weekCalendarTags.prevButton,
    nextButton: weekCalendarTags.nextButton,
    heading: weekCalendarTags.heading,
    grid: weekCalendarTags.grid,
    gridHeader: weekCalendarTags.gridHeader,
    gridBody: weekCalendarTags.gridBody,
    gridRow: weekCalendarTags.gridRow,
    weekNumberHeaderCell: weekCalendarTags.weekNumberHeaderCell,
    headerCell: weekCalendarTags.headerCell,
    row: weekCalendarTags.row,
    weekNumber: weekCalendarTags.weekNumber,
    cell: weekCalendarTags.cell,
    day: weekCalendarTags.day,
  },
  weekCalendarRoot,
  weekCalendarLives,
)

/**
 * Groups all parts of a calendar in which a week is the thing chosen. The value is the week's
 * first day as an ISO 8601 string such as `'2026-11-08'`; any day is read as the first day of its
 * week. Renders a `<div>` element.
 */
export const WeekCalendarRoot = weekCalendarParts.Root
export const WeekCalendarPrevButton = weekCalendarParts.PrevButton
export const WeekCalendarNextButton = weekCalendarParts.NextButton
export const WeekCalendarHeading = weekCalendarParts.Heading
export const WeekCalendarGrid = weekCalendarParts.Grid
export const WeekCalendarGridHeader = /* @__PURE__ */ calendarSection(
  'WeekCalendarGridHeader',
  'thead',
  weekCalendarPrimitive,
  () => weekCalendarParts.GridHeader,
)
export const WeekCalendarGridBody = /* @__PURE__ */ calendarSection(
  'WeekCalendarGridBody',
  'tbody',
  weekCalendarPrimitive,
  () => weekCalendarParts.GridBody,
)
export const WeekCalendarGridRow = /* @__PURE__ */ calendarSection(
  'WeekCalendarGridRow',
  'tr',
  weekCalendarPrimitive,
  () => weekCalendarParts.GridRow,
)
export const WeekCalendarWeekNumberHeaderCell = weekCalendarParts.WeekNumberHeaderCell
export const WeekCalendarHeaderCell = weekCalendarParts.HeaderCell
export const WeekCalendarRow = weekCalendarParts.Row
export const WeekCalendarWeekNumber = weekCalendarParts.WeekNumber
export const WeekCalendarCell = weekCalendarParts.Cell
export const WeekCalendarDay = weekCalendarParts.Day
