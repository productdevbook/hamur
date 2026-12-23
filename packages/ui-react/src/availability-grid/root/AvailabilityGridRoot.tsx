'use client'
import * as React from 'react'
import type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityPaintMode,
  AvailabilityRange,
  AvailabilityResponse,
  AvailabilityTouchMode,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  AvailabilityGridFieldLink,
  availabilityGridPrimitive,
  availabilityGridTags,
  getAvailabilityGridActiveCell,
  getAvailabilityGridData,
  getAvailabilityGridDayText,
  getAvailabilityGridLevelText,
  getAvailabilityGridTimeText,
} from '@hamur/ui-dom/availability-grid'
import type {
  AvailabilityGridCellState as CellState,
  AvailabilityGridChangeReason,
  AvailabilityGridState as RootState,
} from '@hamur/ui-dom/availability-grid'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { NOOP } from '../../internals/noop'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new AvailabilityGridFieldLink(instance))
const selectValue = (state: { value: unknown }) => state.value

/** The input the Field validates and the form submits: its ref is the Field's `validation.inputRef`. */
function HiddenInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'hiddenInput',
    { ref: validation.inputRef, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** The Root's Field side, its hidden input and its status region as its last children. */
const availabilityGridField: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const id = `base-ui-${rootId(instance)}`
  const input = { id, field, form, labelable, scope: undefined } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  return {
    props: {
      ...props,
      children: (
        <React.Fragment>
          {props.children as React.ReactNode}
          <HiddenInput instance={instance} />
          <Status instance={instance} />
        </React.Fragment>
      ),
    },
    commit: () => link.sync(input),
    // The props are new on each render: the controller syncs after every commit of the Root.
    deps: [props, value, field, form, labelable],
  }
}

/** The controller writes the status text. */
function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

const parts = createParts(availabilityGridPrimitive, availabilityGridTags, availabilityGridField)
const RootContext = instanceContext(availabilityGridPrimitive)
const useAvailabilityGridInstance = () => useRootInstance(RootContext, 'AvailabilityGrid')
const Root = parts.Root as unknown as React.FC<Record<string, unknown>>

/** The default text of a part, by the prop it reads. */
function useText<Arg>(read: (state: unknown, options: unknown, arg: Arg) => string, arg: Arg) {
  const instance = useAvailabilityGridInstance()
  const select = React.useCallback(
    (state: unknown, options: unknown) => read(state, options, arg),
    [read, arg],
  )
  return useSelect(instance, select)
}

/** A part rendered once per key: its own `partKey`. */
function useKeyedPart(slot: string, props: object, tag: string) {
  const instance = useAvailabilityGridInstance()
  const partKey = React.useId()
  return usePart(instance, slot, { ...props, partKey } as UsePartProps, tag)
}

/** The button of a header, around the header's children. */
function HeaderButton(props: {
  slot: 'dayButton' | 'timeButton'
  day?: AvailabilityDay | undefined
  time?: string | undefined
  children: React.ReactNode
}) {
  const { slot, ...rest } = props
  return useKeyedPart(slot, rest, 'button')
}

/**
 * Groups all parts of the availability grid: a week, or a list of dates, on which a person paints
 * the times they are free, and on which the answers of several people are read.
 * Renders a `<div>` element.
 */
export const AvailabilityGridRoot = function AvailabilityGridRoot(
  componentProps: AvailabilityGridRoot.Props,
) {
  return <Root {...(componentProps as object)} direction={useDirection()} />
} as unknown as React.FC<AvailabilityGridRoot.Props & React.RefAttributes<HTMLDivElement>>

/**
 * The visible name of the grid. While it is rendered it names the grid in place of the default
 * label.
 * Renders a `<caption>` element.
 */
export const AvailabilityGridCaption = parts.Caption as unknown as React.FC<
  AvailabilityGridCaption.Props & React.RefAttributes<HTMLTableCaptionElement>
>

/**
 * The grid of slots. Its children may be a function of the layout: `days` and `rows`.
 * Renders a `<table>` element.
 */
export function AvailabilityGridGrid(componentProps: AvailabilityGridGrid.Props) {
  const instance = useAvailabilityGridInstance()
  const layout = useSelect(instance, getAvailabilityGridData)
  const { children } = componentProps
  return usePart(
    instance,
    'grid',
    {
      ...componentProps,
      children: typeof children === 'function' ? children(layout) : children,
    } as UsePartProps,
    'table',
  )
}

/**
 * The header row of the grid.
 * Renders a `<thead>` element.
 */
export function AvailabilityGridGridHeader(componentProps: AvailabilityGridGridHeader.Props) {
  return useKeyedPart('gridHeader', componentProps, 'thead')
}

/**
 * The body of the grid.
 * Renders a `<tbody>` element.
 */
export function AvailabilityGridGridBody(componentProps: AvailabilityGridGridBody.Props) {
  return useKeyedPart('gridBody', componentProps, 'tbody')
}

/**
 * A row of the grid.
 * Renders a `<tr>` element.
 */
export function AvailabilityGridGridRow(componentProps: AvailabilityGridGridRow.Props) {
  return useKeyedPart('gridRow', componentProps, 'tr')
}

/**
 * The header of a day, with a button that toggles the whole day. Shows the short name of the day.
 * Renders a `<th>` element with a `<button>` inside.
 */
export function AvailabilityGridDayHeader(componentProps: AvailabilityGridDayHeader.Props) {
  const { day, children } = componentProps
  const text = useText(getAvailabilityGridDayText, day)
  return useKeyedPart(
    'dayHeader',
    {
      ...componentProps,
      children: (
        <HeaderButton slot="dayButton" day={day}>
          {children ?? text}
        </HeaderButton>
      ),
    },
    'th',
  )
}

/**
 * The header of a time, with a button that toggles that time on every day. Shows the start of the
 * slot.
 * Renders a `<th>` element with a `<button>` inside.
 */
export function AvailabilityGridTimeHeader(componentProps: AvailabilityGridTimeHeader.Props) {
  const { time, children } = componentProps
  const text = useText(getAvailabilityGridTimeText, time)
  return useKeyedPart(
    'timeHeader',
    {
      ...componentProps,
      children: (
        <HeaderButton slot="timeButton" time={time}>
          {children ?? text}
        </HeaderButton>
      ),
    },
    'th',
  )
}

/**
 * A slot, named by its day and times.
 * Renders a `<td>` element.
 */
export function AvailabilityGridCell(componentProps: AvailabilityGridCell.Props) {
  return useKeyedPart('cell', componentProps, 'td')
}

/**
 * The slot under the pointer, else the one with focus, with who is free. Hidden from assistive
 * technology: each slot's name and description say it.
 * Renders a `<div>` element.
 */
export function AvailabilityGridActiveCell(componentProps: AvailabilityGridActiveCell.Props) {
  const instance = useAvailabilityGridInstance()
  const cell = useSelect(instance, getAvailabilityGridActiveCell)
  const { children } = componentProps
  return usePart(
    instance,
    'activeCell',
    {
      ...componentProps,
      children: typeof children === 'function' ? children(cell) : (children ?? cell?.text),
    } as UsePartProps,
    'div',
  )
}

/**
 * The legend of the levels.
 * Renders a `<div>` element.
 */
export const AvailabilityGridLegend = parts.Legend as unknown as React.FC<
  AvailabilityGridLegend.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * A level of the legend. Shows how many people it covers.
 * Renders a `<span>` element.
 */
export function AvailabilityGridLegendItem(componentProps: AvailabilityGridLegendItem.Props) {
  const text = useText(getAvailabilityGridLevelText, componentProps.level)
  return useKeyedPart(
    'legendItem',
    { ...componentProps, children: componentProps.children ?? text },
    'span',
  )
}

export interface AvailabilityGridRootState
  extends RootState, Omit<FieldRootState, keyof RootState> {}

export type AvailabilityGridRootChangeEventReason = AvailabilityGridChangeReason
export type AvailabilityGridRootChangeEventDetails =
  BaseUIChangeEventDetails<AvailabilityGridRootChangeEventReason>

export interface AvailabilityGridRootProps extends Omit<
  BaseUIComponentProps<'div', AvailabilityGridRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The free times: ranges of a `day` (0 is Sunday, or a date) with a `start` and an exclusive
   * `end`, `HH:mm`. Use when controlled.
   */
  value?: readonly AvailabilityRange[] | undefined
  /**
   * The free times when the component is initially rendered. Use when uncontrolled.
   * @default []
   */
  defaultValue?: readonly AvailabilityRange[] | undefined
  /**
   * Event handler called when the free times change. `eventDetails.cancel()` refuses the change.
   */
  onValueChange?:
    | ((value: AvailabilityRange[], eventDetails: AvailabilityGridRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * The columns in order: weekdays from 0 (Sunday) to 6, or dates `YYYY-MM-DD`. The seven
   * weekdays when not given.
   */
  days?: readonly AvailabilityDay[] | undefined
  /**
   * The BCP 47 locale of the days, the times and the first day of the week.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The first of the seven weekdays, 0 (Sunday) to 6 (Saturday). The locale's when not given.
   */
  firstDayOfWeek?: number | undefined
  /**
   * The first time shown, `HH:mm`.
   * @default '00:00'
   */
  minTime?: string | undefined
  /**
   * The time the last slot ends, `HH:mm` or `24:00`.
   * @default '24:00'
   */
  maxTime?: string | undefined
  /**
   * The minutes of a slot.
   * @default 30
   */
  slotDuration?: number | undefined
  /**
   * Whether the slot of a day that starts at a time cannot be painted.
   */
  isSlotUnavailable?: ((day: AvailabilityDay, time: string) => boolean) | undefined
  /**
   * Whether painting adds or removes. With `auto`, the first slot decides.
   * @default 'auto'
   */
  paintMode?: AvailabilityPaintMode | undefined
  /**
   * With `hold`, a swipe scrolls and a drag after a hold paints. With `drag`, a finger paints at
   * once and does not scroll.
   * @default 'hold'
   */
  touchMode?: AvailabilityTouchMode | undefined
  /**
   * The touch hold before painting, in milliseconds.
   * @default 250
   */
  longPressDelay?: number | undefined
  /**
   * Each person's answer, `{ id, label, value }`: shows how many are free in each slot.
   */
  responses?: readonly AvailabilityResponse[] | undefined
  /**
   * The number of levels the counts of `responses` map to, level 0 included. At least 2.
   * @default 5
   */
  levels?: number | undefined
  /**
   * Maps how many are free to a level, replacing the linear mapping to the number of responses.
   */
  getLevel?: ((count: number, scale: { max: number; levels: number }) => number) | undefined
  /**
   * Whether the user should be unable to change the value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether a time is required before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * The texts the grid adds, with `{placeholders}`.
   */
  labels?: Partial<AvailabilityGridLabels> | undefined
}

export interface AvailabilityGridCaptionState {}
export interface AvailabilityGridGridState {}
export interface AvailabilityGridGridHeaderState {}
export interface AvailabilityGridGridBodyState {}
export interface AvailabilityGridGridRowState {}
export interface AvailabilityGridLegendState {}
export interface AvailabilityGridCaptionProps extends BaseUIComponentProps<
  'caption',
  AvailabilityGridCaptionState
> {}
export interface AvailabilityGridGridProps extends Omit<
  BaseUIComponentProps<'table', AvailabilityGridGridState>,
  'children'
> {
  /**
   * The content, or a function of the layout: `days` and `rows`.
   */
  children?: React.ReactNode | ((layout: AvailabilityGridLayout) => React.ReactNode) | undefined
}
export interface AvailabilityGridGridHeaderProps extends BaseUIComponentProps<
  'thead',
  AvailabilityGridGridHeaderState
> {}
export interface AvailabilityGridGridBodyProps extends BaseUIComponentProps<
  'tbody',
  AvailabilityGridGridBodyState
> {}
export interface AvailabilityGridGridRowProps extends BaseUIComponentProps<
  'tr',
  AvailabilityGridGridRowState
> {}
export interface AvailabilityGridLegendProps extends BaseUIComponentProps<
  'div',
  AvailabilityGridLegendState
> {}

export interface AvailabilityGridDayHeaderState {
  /** The day of the header. */
  day: AvailabilityDay
}
export interface AvailabilityGridDayHeaderProps extends BaseUIComponentProps<
  'th',
  AvailabilityGridDayHeaderState
> {
  /**
   * The day: one of the layout's `days`.
   */
  day: AvailabilityDay
}

export interface AvailabilityGridTimeHeaderState {
  /** The start of the slot, `HH:mm`. */
  time: string
}
export interface AvailabilityGridTimeHeaderProps extends BaseUIComponentProps<
  'th',
  AvailabilityGridTimeHeaderState
> {
  /**
   * The start of the slot, `HH:mm`: the `time` of one of the layout's `rows`.
   */
  time: string
}

export interface AvailabilityGridCellState extends CellState {}
export interface AvailabilityGridCellProps extends BaseUIComponentProps<
  'td',
  AvailabilityGridCellState
> {
  /**
   * The day: one of the layout's `days`.
   */
  day: AvailabilityDay
  /**
   * The start of the slot, `HH:mm`: the `time` of one of the layout's `rows`.
   */
  time: string
}

export interface AvailabilityGridActiveCellState {
  /** The slot shown, `null` while no slot is hovered or focused. */
  cell: AvailabilityActiveCell | null
}
export interface AvailabilityGridActiveCellProps extends Omit<
  BaseUIComponentProps<'div', AvailabilityGridActiveCellState>,
  'children'
> {
  /**
   * The content, or a function of the slot, or `null` for none.
   */
  children?:
    | React.ReactNode
    | ((cell: AvailabilityActiveCell | null) => React.ReactNode)
    | undefined
}

export interface AvailabilityGridLegendItemState {
  /** The level of the item. */
  level: number
}
export interface AvailabilityGridLegendItemProps extends BaseUIComponentProps<
  'span',
  AvailabilityGridLegendItemState
> {
  /**
   * The level of the item, 0 to `levels - 1`.
   */
  level: number
}

export namespace AvailabilityGridRoot {
  export type State = AvailabilityGridRootState
  export type Props = AvailabilityGridRootProps
  export type ChangeEventReason = AvailabilityGridRootChangeEventReason
  export type ChangeEventDetails = AvailabilityGridRootChangeEventDetails
  export type Labels = AvailabilityGridLabels
}
export namespace AvailabilityGridCaption {
  export type State = AvailabilityGridCaptionState
  export type Props = AvailabilityGridCaptionProps
}
export namespace AvailabilityGridGrid {
  export type State = AvailabilityGridGridState
  export type Props = AvailabilityGridGridProps
  export type Layout = AvailabilityGridLayout
}
export namespace AvailabilityGridGridHeader {
  export type State = AvailabilityGridGridHeaderState
  export type Props = AvailabilityGridGridHeaderProps
}
export namespace AvailabilityGridGridBody {
  export type State = AvailabilityGridGridBodyState
  export type Props = AvailabilityGridGridBodyProps
}
export namespace AvailabilityGridGridRow {
  export type State = AvailabilityGridGridRowState
  export type Props = AvailabilityGridGridRowProps
}
export namespace AvailabilityGridDayHeader {
  export type State = AvailabilityGridDayHeaderState
  export type Props = AvailabilityGridDayHeaderProps
}
export namespace AvailabilityGridTimeHeader {
  export type State = AvailabilityGridTimeHeaderState
  export type Props = AvailabilityGridTimeHeaderProps
}
export namespace AvailabilityGridCell {
  export type State = AvailabilityGridCellState
  export type Props = AvailabilityGridCellProps
}
export namespace AvailabilityGridActiveCell {
  export type State = AvailabilityGridActiveCellState
  export type Props = AvailabilityGridActiveCellProps
}
export namespace AvailabilityGridLegend {
  export type State = AvailabilityGridLegendState
  export type Props = AvailabilityGridLegendProps
}
export namespace AvailabilityGridLegendItem {
  export type State = AvailabilityGridLegendItemState
  export type Props = AvailabilityGridLegendItemProps
}
