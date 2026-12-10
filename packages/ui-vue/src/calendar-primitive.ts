/**
 * What the six calendars share in Vue: the Root's capability (its Field side, the hidden inputs,
 * the entries and the status region after it) and the parts, which read the instance of whichever
 * of the six Roots they are placed in.
 */
import {
  createTextVNode,
  defineComponent,
  computed,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  useId,
  watch,
} from 'vue'
import type { Component, InjectionKey, PropType, VNode } from 'vue'
import { formatDayNumber, getCalendarPeriodText, getWeekdayName, parseDate } from '@hamur/ui-core'
import type { CalendarUnit } from '@hamur/ui-core'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { resolveCalendarCellUnit } from '@hamur/ui-dom/calendar'
import {
  CalendarFieldLink,
  calendarHiddenInputs,
  calendarModel,
  calendarPrimitive,
  calendarStatus,
  getCalendarGridData,
  getCalendarHeadingLabel,
  getCalendarMonthGridData,
  getCalendarYearGridData,
  isCalendarViewShown,
} from '@hamur/ui-dom/calendar-primitive'
import type { calendarTags } from '@hamur/ui-dom/calendar-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from './direction'
import {
  useBaseUiId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useLabelableContext,
} from './internals'
import {
  createParts,
  injectInstance,
  instanceKey,
  modelChange,
  useOption,
  usePart,
  useSelect,
  withoutModels,
} from './primitive'
import type { Parts, PartLife, RootCapability } from './primitive'
import { toFieldLike, toLabelableLike, useHiddenInput } from './primitive-form'
import type { InputRef } from './primitive-form'
import { elementProps, getHiddenInputType } from './valuePopup'
import { ATTRS, renderElement } from './useRender'

/**
 * What a picker gives the Root it renders as its calendar: the public name its development
 * warnings use. Without a host a Root names itself.
 */
export interface CalendarHost {
  componentName?: string | undefined
}

export const CalendarHostKey: InjectionKey<CalendarHost | undefined> = Symbol('CalendarHost')

interface CalendarGridContextValue {
  readonly unit: CalendarUnit
  readonly month: string
}

interface CalendarCellContextValue {
  readonly value: string | null
  readonly unit: CalendarUnit | null
}

const CalendarGridKey: InjectionKey<CalendarGridContextValue> = Symbol('CalendarGrid')
const CalendarCellKey: InjectionKey<CalendarCellContextValue> = Symbol('CalendarCell')

const selectValue = (state: { value: unknown }) => state.value
const selectModel = (state: unknown, options: unknown) => calendarModel(state, options)
const selectLocale = (state: unknown, options: unknown) => calendarModel(state, options).locale
const selectStatus = (state: unknown, options: unknown) => calendarStatus(state, options)
const selectInputType = (state: unknown, options: unknown) =>
  calendarHiddenInputs(state, options).input.type
const selectEntries = (state: unknown, options: unknown) =>
  calendarHiddenInputs(state, options)
    .entries.map((entry) => entry.key)
    .join('\n')

const text = (value: string | null) =>
  (value == null ? [] : [createTextVNode(value)]) as unknown as VNode[]

/** An entry of the hidden inputs: one `input` per selected value of a `multiple` calendar. */
const CalendarEntry = /* @__PURE__ */ defineComponent({
  name: 'CalendarEntry',
  props: {
    instance: { type: Object as PropType<AnyInstance>, required: true },
    entry: { type: String, required: true },
  },
  setup(props) {
    const part = usePart(props.instance, 'entry', 'input')
    return () => part({ partKey: props.entry }, {})
  },
})

const CalendarEntries = /* @__PURE__ */ defineComponent({
  name: 'CalendarEntries',
  props: { instance: { type: Object as PropType<AnyInstance>, required: true } },
  setup(props) {
    const entries = useOption(props.instance, selectEntries)
    return () =>
      entries.value
        ? entries.value
            .split('\n')
            .map((entry) => h(CalendarEntry, { key: entry, instance: props.instance, entry }))
        : null
  },
})

/**
 * The Root of a calendar: it is its Field's control (`CalendarFieldLink`), provides its instance to
 * the shared parts and renders the hidden inputs, the entries and the status region after its
 * element. The text direction is an option the Root reads; `v-model:visibleMonth` and
 * `v-model:visibleYear` follow their changes through `modelChange`.
 */
export const calendarRoot: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined } },
  outside:
    'Base UI: CalendarRootContext is missing. Calendar parts must be placed within <Calendar.Root>, <RangeCalendar.Root>, <MonthCalendar.Root>, <MonthRangeCalendar.Root>, <YearCalendar.Root> or <YearRangeCalendar.Root>.',
  before(props, attrs) {
    const direction = useDirection()
    const host = inject(CalendarHostKey, undefined)
    const onVisibleMonthChange = modelChange(props, attrs, 'visibleMonth')
    const onVisibleYearChange = modelChange(props, attrs, 'visibleYear')
    return () => ({
      direction: direction.value,
      componentName: host?.componentName,
      valueWithoutHandler:
        props.value !== undefined && props.onValueChange == null && attrs['onUpdate:value'] == null,
      onVisibleMonthChange,
      onVisibleYearChange,
    })
  },
  setup(instance, props, attrs, expose) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = toLabelableLike(useLabelableContext())
    const fieldset = useFieldsetContext()
    provide(instanceKey(calendarPrimitive), instance)
    provide(CalendarHostKey, undefined)
    const link = new CalendarFieldLink(instance)
    const generated = useBaseUiId()
    const value = useSelect(instance, selectValue)
    const type = useOption(instance, selectInputType)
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
    // The calendar leaves its Field before the Field publishes: Vue runs parents' post effects first.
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
    const endInput = usePart(instance, 'endInput', 'input')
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
        return withoutModels(rest, ['visibleMonth', 'visibleYear'])
      },
      element(element) {
        root = (element as HTMLElement | undefined) ?? null
      },
      after: () => [
        hiddenInput(
          {},
          type.value === undefined
            ? {
                type: getHiddenInputType(
                  field.provided,
                  field.name.value ?? (props.name as string | undefined),
                  undefined,
                  Boolean(props.required),
                  props.inputRef,
                ),
              }
            : {},
        ),
        endInput({}, {}),
        h(CalendarEntries, { instance }),
        status({}, {}, () => text(statusText.value)),
      ],
    }
  },
}

/** A part keyed by itself: its slot's `key` is the component's own, so its siblings are not it. */
export const keyed = (props: Record<string, unknown>) => {
  const key = useId()
  return new Proxy(props, {
    get: (target, name, receiver) =>
      name === 'partKey' ? key : Reflect.get(target, name, receiver),
  })
}

/** The default slot is called with the part's state, its fields and `state`. */
export const stateSlot = (slot: unknown) =>
  slot &&
  (({ state }: { state: object }) => (slot as (arg: object) => VNode[])({ ...state, state }))

const navLife: PartLife = () => ({ children: stateSlot as never })

const headingLife: PartLife = (instance, props) => {
  const model = useOption(instance, selectModel)
  return {
    props: keyed(props),
    children: (slot) =>
      slot ??
      (() => text(getCalendarHeadingLabel(model.value, (props.offset as number | undefined) ?? 0))),
  }
}

/** A Grid, MonthGrid or YearGrid: its Cells read its unit and month, its slot gets its data. */
const gridLife =
  <Data extends object>(
    unit: CalendarUnit,
    data: (model: ReturnType<typeof calendarModel>, offset: number) => Data,
  ): PartLife<{}, { default?: (grid: Data) => VNode[] }> =>
  (instance, props) => {
    const model = useOption(instance, selectModel)
    const offset = () => (props.offset as number | undefined) ?? 0
    const grid = computed(() =>
      isCalendarViewShown(model.value, unit) ? data(model.value, offset()) : null,
    )
    provide(CalendarGridKey, {
      unit,
      get month() {
        return unit === 'day' ? ((grid.value as { month?: string } | null)?.month ?? '') : ''
      },
    })
    return {
      props: keyed(props),
      children: (slot) => slot && (() => (grid.value ? (slot as any)(grid.value) : [])),
    }
  }

export const sectionLife: PartLife = (_, props) => ({ props: keyed(props) })

const headerCellLife: PartLife = (instance, props) => {
  const locale = useOption(instance, selectLocale)
  return {
    props: keyed(props),
    children: (slot) =>
      slot ?? (() => text(getWeekdayName(locale.value, props.weekday as number, 'short'))),
  }
}

function useGridContext() {
  const grid = inject(CalendarGridKey, undefined)
  if (!grid) {
    throw new Error(
      'Base UI: CalendarGridContext is missing. Cell, Day, Month and Year must be placed within <Calendar.Grid>, <Calendar.MonthGrid> or <Calendar.YearGrid>.',
    )
  }
  return grid
}

function useCellContext(part: string) {
  const cell = inject(CalendarCellKey, undefined)
  if (!cell) {
    throw new Error(
      `Base UI: CalendarCellContext is missing. Calendar.${part} must be placed within <Calendar.Cell>.`,
    )
  }
  return cell
}

/** A Cell resolves its value and unit for the Day, Month and Year inside it. */
const cellLife: PartLife = (_instance, props) => {
  const grid = useGridContext()
  const resolved = computed(() =>
    resolveCalendarCellUnit(
      { date: props.date as string, month: props.month as string, year: props.year as string },
      grid.unit,
      undefined,
      false,
    ),
  )
  provide(CalendarCellKey, {
    get value() {
      return resolved.value?.value ?? null
    },
    get unit() {
      return resolved.value?.unit ?? null
    },
  })
  const key = useId()
  return {
    props: new Proxy(props, {
      get: (target, name, receiver) =>
        name === 'partKey'
          ? key
          : name === 'gridUnit'
            ? grid.unit
            : name === 'gridMonth'
              ? grid.month
              : Reflect.get(target, name, receiver),
    }),
    children: stateSlot as never,
  }
}

/** A Day renders nothing outside a day Cell. */
const dayLife: PartLife = (instance, props) => {
  const grid = useGridContext()
  const cell = useCellContext('Day')
  const locale = useOption(instance, selectLocale)
  const key = useId()
  const isDay = () => cell.unit === 'day' && cell.value != null
  return {
    props: new Proxy(props, {
      get: (target, name, receiver) =>
        name === 'partKey'
          ? key
          : name === 'date'
            ? cell.value
            : name === 'gridMonth'
              ? grid.month
              : Reflect.get(target, name, receiver),
    }),
    hidden: () => !isDay(),
    children: (slot) =>
      slot
        ? (stateSlot(slot) as never)
        : () => text(formatDayNumber(locale.value, parseDate(cell.value ?? '')?.day ?? 0)),
  }
}

const periodLife =
  (part: 'Month' | 'Year', unit: 'month' | 'year'): PartLife =>
  (instance, props) => {
    const cell = useCellContext(part)
    const locale = useOption(instance, selectLocale)
    const key = useId()
    return {
      props: new Proxy(props, {
        get: (target, name, receiver) =>
          name === 'partKey'
            ? key
            : name === 'cellUnit'
              ? cell.unit
              : name === 'cellValue'
                ? cell.value
                : Reflect.get(target, name, receiver),
      }),
      children: (slot) =>
        slot
          ? (stateSlot(slot) as never)
          : () =>
              text(
                cell.unit === unit && cell.value
                  ? getCalendarPeriodText(locale.value, unit, cell.value)
                  : null,
              ),
    }
  }

/**
 * The parts of every calendar: the Root of `Calendar`, and the parts the other five Roots share.
 * Each one reads the instance the Root of its calendar provides.
 */
const calendarLives = {
  prevButton: navLife,
  nextButton: navLife,
  heading: headingLife,
  viewTrigger: navLife,
  grid: gridLife('day', getCalendarGridData),
  monthGrid: gridLife('month', (model, offset) => getCalendarMonthGridData(model, offset)),
  yearGrid: gridLife('year', (model, offset) => getCalendarYearGridData(model, offset)),
  gridHeader: sectionLife,
  gridBody: sectionLife,
  gridRow: sectionLife,
  headerCell: headerCellLife,
  cell: cellLife,
  day: dayLife,
  month: periodLife('Month', 'month'),
  year: periodLife('Year', 'year'),
}

/** What a calendar's Root takes besides its primitive's options. */
export interface CalendarRootExtra {
  /** A ref to access the hidden input element. */
  inputRef?: InputRef | undefined
}

/** The parts of every calendar, written out so that a declaration file names them. */
export type CalendarParts = Parts<
  typeof calendarPrimitive,
  Pick<
    typeof calendarTags,
    | 'root'
    | 'prevButton'
    | 'nextButton'
    | 'heading'
    | 'viewTrigger'
    | 'grid'
    | 'monthGrid'
    | 'yearGrid'
    | 'gridHeader'
    | 'gridBody'
    | 'gridRow'
    | 'headerCell'
    | 'cell'
    | 'day'
    | 'month'
    | 'year'
  >,
  CalendarRootExtra,
  typeof calendarLives
>

/** The Root of the calendar of a primitive. */
export type CalendarRootOf<P extends Primitive> = Parts<
  P,
  { readonly root: 'div' },
  CalendarRootExtra
>['Root']

/**
 * The parts of every calendar: the Root of `Calendar`, and the parts the other five Roots share.
 * Each one reads the instance the Root of its calendar provides.
 */
export const calendarParts: CalendarParts = createParts(
  calendarPrimitive,
  {
    root: 'div',
    prevButton: 'button',
    nextButton: 'button',
    heading: 'h2',
    viewTrigger: 'button',
    grid: 'table',
    monthGrid: 'table',
    yearGrid: 'table',
    gridHeader: 'thead',
    gridBody: 'tbody',
    gridRow: 'tr',
    headerCell: 'th',
    cell: 'td',
    day: 'span',
    month: 'span',
    year: 'span',
  },
  calendarRoot,
  calendarLives,
)

/** GridHeader, GridBody and GridRow: `part`, the keyed slot of the calendar they are in, a plain element outside one. */
export const calendarSection = (
  name: string,
  tag: string,
  primitive: Primitive,
  part: () => Component,
) =>
  defineComponent({
    name,
    inheritAttrs: false,
    props: elementProps,
    setup(props, { attrs, slots }) {
      if (injectInstance(primitive)) return () => h(part(), { ...attrs, ...props }, slots)
      return () =>
        renderElement(tag, {
          attrs,
          render: props.render,
          props: [ATTRS],
          children: () => slots.default?.(),
        })
    },
  })

export const CalendarGridHeader = /* @__PURE__ */ calendarSection(
  'CalendarGridHeader',
  'thead',
  calendarPrimitive,
  () => calendarParts.GridHeader,
)
export const CalendarGridBody = /* @__PURE__ */ calendarSection(
  'CalendarGridBody',
  'tbody',
  calendarPrimitive,
  () => calendarParts.GridBody,
)
export const CalendarGridRow = /* @__PURE__ */ calendarSection(
  'CalendarGridRow',
  'tr',
  calendarPrimitive,
  () => calendarParts.GridRow,
)
