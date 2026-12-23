import { createTextVNode, useId } from 'vue'
import type { VNode } from 'vue'
import type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridLayout,
  AvailabilityRange,
  ChangeEventDetails,
  FieldRootState,
} from '@hamur/ui-core'
import {
  AvailabilityGridFieldLink,
  availabilityGridModel,
  availabilityGridPrimitive,
  availabilityGridTags,
  getAvailabilityGridActiveCell,
  getAvailabilityGridData,
  getAvailabilityGridDayText,
  getAvailabilityGridLevelText,
  getAvailabilityGridTimeText,
} from '@hamur/ui-dom/availability-grid'
import type {
  AvailabilityGridCellState,
  AvailabilityGridChangeReason,
  AvailabilityGridState,
} from '@hamur/ui-dom/availability-grid'
import { keyed, stateSlot } from '../calendar-primitive'
import { useDirection } from '../direction'
import { useFieldContext } from '../internals'
import { createParts, useOption, usePart } from '../primitive'
import type { Parts, PartLife, RootCapability } from '../primitive'
import { groupControl, useHiddenInput } from '../primitive-form'

export {
  addAvailabilityRanges,
  getAvailabilityFormValue,
  isAvailabilityDay,
  isSameAvailability,
  normalizeAvailabilityRanges,
  removeAvailabilityRanges,
} from '@hamur/ui-core'
export type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridDay,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityGridRow as AvailabilityGridRowData,
  AvailabilityLegendLevel,
  AvailabilityPaint,
  AvailabilityPaintMode,
  AvailabilityRange,
  AvailabilityResponse,
  AvailabilityTouchMode,
} from '@hamur/ui-core'
export type { AvailabilityGridCellState }

export interface AvailabilityGridRootState
  extends AvailabilityGridState, Omit<FieldRootState, keyof AvailabilityGridState> {}
export type AvailabilityGridRootChangeEventReason = AvailabilityGridChangeReason
export type AvailabilityGridRootChangeEventDetails =
  ChangeEventDetails<AvailabilityGridRootChangeEventReason>
export type AvailabilityGridRootValue = AvailabilityRange[]

export interface AvailabilityGridDayHeaderState {
  /** The day of the header. */
  day: AvailabilityDay
}
export interface AvailabilityGridTimeHeaderState {
  /** The start of the slot, `HH:mm`. */
  time: string
}
export interface AvailabilityGridActiveCellState {
  /** The slot shown, `null` while no slot is hovered or focused. */
  cell: AvailabilityActiveCell | null
}
export interface AvailabilityGridLegendItemState {
  /** The level of the item. */
  level: number
}

const group = groupControl(AvailabilityGridFieldLink, { scoped: false })

const text = (value: string | null | undefined) =>
  (value ? [createTextVNode(value)] : []) as unknown as VNode[]

/**
 * The Root is its Field's control (`AvailabilityGridFieldLink`), takes the text direction, and
 * ends with the hidden input and the status region, whose text the controller writes.
 */
const root: RootCapability = {
  props: {},
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = group.setup(instance, props, attrs, expose, sync)
    const field = useFieldContext()
    // Bound once mounted, when the form it resets with is its ancestor.
    const hidden = useHiddenInput(instance, field.validation, () => undefined, 'hiddenInput', true)
    const status = usePart(instance, 'status', 'div')
    return {
      attrs: control.attrs,
      after: () => [],
      end: () => [hidden({}, {}), status({}, {})] as VNode[],
    }
  },
}

const gridLife: PartLife<{}, { default?: (layout: AvailabilityGridLayout) => VNode[] }> = (
  instance,
) => {
  const layout = useOption(instance, getAvailabilityGridData)
  return {
    children: (slot) =>
      slot &&
      (() => (slot as unknown as (layout: AvailabilityGridLayout) => VNode[])(layout.value)),
  }
}

const keyedLife: PartLife = (_instance, props) => ({
  props: keyed(props),
  children: stateSlot as never,
})

/** A header: its button around the default slot, or around the text of its day or time. */
const headerLife =
  (
    button: 'dayButton' | 'timeButton',
    prop: 'day' | 'time',
    read: (state: unknown, options: unknown, value: never) => string,
  ): PartLife =>
  (instance, props) => {
    const model = useOption(instance, availabilityGridModel)
    const part = usePart(instance, button, 'button')
    const partKey = useId()
    return {
      props: keyed(props),
      children: (slot) => (slotProps) => {
        void model.value
        const value = props[prop]
        const content = slot && (stateSlot(slot) as (arg: typeof slotProps) => VNode[])
        return [
          part({ partKey, [prop]: value }, {}, () =>
            content
              ? content(slotProps)
              : text(read(instance.state, instance.options, value as never)),
          ) as VNode,
        ]
      },
    }
  }

const legendItemLife: PartLife = (instance, props) => {
  const model = useOption(instance, availabilityGridModel)
  return {
    props: keyed(props),
    children: (slot) =>
      slot
        ? (stateSlot(slot) as never)
        : () => {
            void model.value
            return text(
              getAvailabilityGridLevelText(instance.state, instance.options, props.level as number),
            )
          },
  }
}

const activeCellLife: PartLife<
  {},
  { default?: (cell: AvailabilityActiveCell | null) => VNode[] }
> = (instance) => {
  const cell = useOption(instance, getAvailabilityGridActiveCell)
  return {
    children: (slot) => () =>
      slot
        ? (slot as unknown as (cell: AvailabilityActiveCell | null) => VNode[])(cell.value)
        : text(cell.value?.text),
  }
}

const lives = {
  grid: gridLife,
  gridHeader: keyedLife,
  gridBody: keyedLife,
  gridRow: keyedLife,
  dayHeader: headerLife('dayButton', 'day', getAvailabilityGridDayText),
  timeHeader: headerLife('timeButton', 'time', getAvailabilityGridTimeText),
  cell: keyedLife,
  activeCell: activeCellLife,
  legendItem: legendItemLife,
}

const tags = {
  root: availabilityGridTags.root,
  caption: availabilityGridTags.caption,
  grid: availabilityGridTags.grid,
  gridHeader: availabilityGridTags.gridHeader,
  gridBody: availabilityGridTags.gridBody,
  gridRow: availabilityGridTags.gridRow,
  dayHeader: availabilityGridTags.dayHeader,
  timeHeader: availabilityGridTags.timeHeader,
  cell: availabilityGridTags.cell,
  activeCell: availabilityGridTags.activeCell,
  legend: availabilityGridTags.legend,
  legendItem: availabilityGridTags.legendItem,
}

/** The parts of an AvailabilityGrid, written out so that a declaration file names them. */
export type AvailabilityGridParts = Parts<
  typeof availabilityGridPrimitive,
  typeof tags,
  {},
  typeof lives
>

const parts: AvailabilityGridParts = createParts(availabilityGridPrimitive, tags, root, lives)

/**
 * Groups all parts of the availability grid: a week, or a list of dates, on which a person paints
 * the times they are free, and on which the answers of several people are read. Renders a
 * `<div>` element.
 */
export const AvailabilityGridRoot = parts.Root
/** The visible name of the grid. Renders a `<caption>` element. */
export const AvailabilityGridCaption = parts.Caption
/** The grid of slots; its default slot gets `days` and `rows`. Renders a `<table>` element. */
export const AvailabilityGridGrid = parts.Grid
/** The header row of the grid. Renders a `<thead>` element. */
export const AvailabilityGridGridHeader = parts.GridHeader
/** The body of the grid. Renders a `<tbody>` element. */
export const AvailabilityGridGridBody = parts.GridBody
/** A row of the grid. Renders a `<tr>` element. */
export const AvailabilityGridGridRow = parts.GridRow
/** The header of a day, with a button that toggles the whole day. Renders a `<th>` element. */
export const AvailabilityGridDayHeader = parts.DayHeader
/** The header of a time, with a button that toggles it on every day. Renders a `<th>` element. */
export const AvailabilityGridTimeHeader = parts.TimeHeader
/** A slot, named by its day and times. Renders a `<td>` element. */
export const AvailabilityGridCell = parts.Cell
/** The hovered or focused slot, hidden from assistive technology. Renders a `<div>` element. */
export const AvailabilityGridActiveCell = parts.ActiveCell
/** The legend of the levels. Renders a `<div>` element. */
export const AvailabilityGridLegend = parts.Legend
/** A level of the legend, the counts it covers shown. Renders a `<span>` element. */
export const AvailabilityGridLegendItem = parts.LegendItem

export const AvailabilityGrid: AvailabilityGridParts = {
  Root: AvailabilityGridRoot,
  Caption: AvailabilityGridCaption,
  Grid: AvailabilityGridGrid,
  GridHeader: AvailabilityGridGridHeader,
  GridBody: AvailabilityGridGridBody,
  GridRow: AvailabilityGridGridRow,
  DayHeader: AvailabilityGridDayHeader,
  TimeHeader: AvailabilityGridTimeHeader,
  Cell: AvailabilityGridCell,
  ActiveCell: AvailabilityGridActiveCell,
  Legend: AvailabilityGridLegend,
  LegendItem: AvailabilityGridLegendItem,
}
