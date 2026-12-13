import { computed, createTextVNode, h, provide } from 'vue'
import type { PropType, VNode } from 'vue'
import type { TimePickerColumnType } from '@hamur/ui-core'
import { timePickerPrimitive } from '@hamur/ui-dom/time-picker'
import {
  getTimePickerColumnLabel,
  getTimePickerColumnView,
  getTimePickerColumns,
  getTimePickerListView,
  timePickerPartTags,
} from '@hamur/ui-dom/time-picker-primitive'
import type {
  TimePickerListboxView,
  TimePickerOptionView,
} from '@hamur/ui-dom/time-picker-primitive'
import { hideLabelling, readLabelling } from '../labelledLife'
import { withProps } from '../listbox/lives'
import { pickerCapability } from '../picker-primitive'
import { createParts, instanceKey, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'

export interface TimePickerListState {
  /** Whether no time can be chosen. */
  empty: boolean
}
export interface TimePickerColumnsState {}
export interface TimePickerColumnState {
  /** The segment the column lists. */
  type: TimePickerColumnType
}
export interface TimePickerColumnLabelState {
  /** The column the label names. */
  type: TimePickerColumnType
}
export interface TimePickerOptionState {
  /** Whether the option is the value, or the field's part. */
  selected: boolean
  /** Whether the option holds the tab stop. */
  highlighted: boolean
  /** Whether the option cannot be chosen. */
  unavailable: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

/** What a List's or a Column's default slot is given. */
export type TimePickerListSlot = TimePickerListboxView

export type { TimePickerOptionView }

/** The capability of both time pickers' Roots: the pickers', and the parts below read the instance. */
export const timePickerCapability: RootCapability<any> = {
  ...pickerCapability,
  setup(instance, ...rest) {
    provide(instanceKey(timePickerPrimitive), instance)
    return pickerCapability.setup(instance, ...rest)
  },
}

const text = (value: string) => createTextVNode(value)

const COLUMN_SIGNALS = {
  hour: (state: unknown, options: unknown) => getTimePickerColumnView(state, options, 'hour'),
  minute: (state: unknown, options: unknown) => getTimePickerColumnView(state, options, 'minute'),
  second: (state: unknown, options: unknown) => getTimePickerColumnView(state, options, 'second'),
  dayPeriod: (state: unknown, options: unknown) =>
    getTimePickerColumnView(state, options, 'dayPeriod'),
}
const listSignal = (state: unknown, options: unknown) => getTimePickerListView(state, options)
const columnsSignal = (state: unknown, options: unknown) =>
  getTimePickerColumns(state, options).join(' ')

/** The options of a listbox: its view, read again when the instance or the part's props change. */
const listboxLife =
  (column: boolean): PartLife<{}, { default?: (list: TimePickerListSlot) => VNode[] }> =>
  (instance, props, attrs) => {
    const type = () => props.type as TimePickerColumnType
    const signal = column ? null : useOption(instance, listSignal)
    const signals = column ? useOption(instance, COLUMN_SIGNALS[type()]) : null
    const view = computed(() => {
      void (signal ?? signals)!.value
      const own = {
        step: props.step as number | undefined,
        hideUnavailable: Boolean(props.hideUnavailable),
      }
      return column
        ? getTimePickerColumnView(instance.state, instance.options, type(), own)
        : getTimePickerListView(instance.state, instance.options, own)
    })
    return {
      attrs: hideLabelling(attrs),
      props: readLabelling(props, attrs),
      children: (slot) => () => {
        const current = view.value
        if (slot) return (slot as any)(current)
        return current.options.map((option) => h(parts.Option, { key: option.key, option }))
      },
    }
  }

const optionLife: PartLife<
  {},
  { default?: (option: TimePickerOptionState & { option: TimePickerOptionView }) => VNode[] }
> = (_instance, props) => ({
  props: withProps(props, {
    partKey: () => (props.option as TimePickerOptionView | undefined)?.key,
  }),
  children: (slot) => (arg: any) => {
    const option = props.option as TimePickerOptionView | undefined
    if (!option) return []
    if (slot) return (slot as any)({ ...arg.state, option })
    return [text(option.label)]
  },
})
optionLife.props = {
  option: { type: Object as PropType<TimePickerOptionView>, default: undefined },
}

const columnsLife: PartLife = (instance, props, attrs) => {
  const types = useOption(instance, columnsSignal)
  return {
    attrs: hideLabelling(attrs),
    props: readLabelling(props, attrs),
    children: (slot) => () =>
      slot
        ? (slot as any)({})
        : types.value
            .split(' ')
            .filter(Boolean)
            .map((type) => h(parts.Column, { key: type, type: type as TimePickerColumnType })),
  }
}

const columnLabelLife: PartLife = (instance, props) => {
  const signal = useOption(instance, listSignal)
  const label = computed(() => {
    void signal.value
    return getTimePickerColumnLabel(
      instance.state,
      instance.options,
      props.type as TimePickerColumnType,
    )
  })
  return {
    children: (slot) => () => (slot ? (slot as any)({ type: props.type }) : [text(label.value)]),
  }
}

const parts = createParts(
  timePickerPrimitive,
  {
    list: timePickerPartTags.list,
    option: timePickerPartTags.option,
    columns: timePickerPartTags.columns,
    column: timePickerPartTags.column,
    columnLabel: timePickerPartTags.columnLabel,
  },
  timePickerCapability,
  {
    list: listboxLife(false),
    option: optionLife,
    columns: columnsLife,
    column: listboxLife(true),
    columnLabel: columnLabelLife,
  },
)

/** The times to choose from: a `listbox` with a roving tab stop. Renders a `<div>` element. */
export const TimePickerList = parts.List

/** One choice of the List or of a Column: an `option`. Renders a `<div>` element. */
export const TimePickerOption = parts.Option

/** The group of Columns, one per segment of the field. Renders a `<div>` element. */
export const TimePickerColumns = parts.Columns

/** The choices of one segment: a `listbox` named by its unit. Renders a `<div>` element. */
export const TimePickerColumn = parts.Column

/** The visible heading of a Column, hidden from assistive technology. Renders a `<div>` element. */
export const TimePickerColumnLabel = parts.ColumnLabel
