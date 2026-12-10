'use client'
import * as React from 'react'
import type { DataTableLabels, DataTableSort } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { dataTablePrimitive, dataTableTags } from '@hamur/ui-dom/data-table-primitive'
import type {
  DataTableApi,
  DataTableOptions,
  DataTableRowPart,
} from '@hamur/ui-dom/data-table-primitive'
import type { DataTableHighlightDetails } from '@hamur/ui-dom/data-table'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import {
  createParts,
  instanceContext,
  memo,
  usePart,
  useRootInstance,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'
import { useDataTableRowContext } from '../row/DataTableRowContext'

const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'DataTable',
    itemAria: 'none',
    layout: 'table',
    registry: (instance.api as unknown as DataTableApi).virtualizer,
  }),
)

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

const dataTableRoot: RootCapability = (instance, options, props) => {
  const { rows } = options as Partial<DataTableOptions>
  const state = React.useMemo(
    () => ({ collection: rows ?? EMPTY_ARRAY, groups: null, activeItem: null, columns: null }),
    [rows],
  )
  const children = (
    <VirtualizerHostProvider host={hostOf(instance)} state={state}>
      {props.children as React.ReactNode}
    </VirtualizerHostProvider>
  )
  return {
    props: { ...props, children },
    after: <Status instance={instance} />,
    commit: () => (instance.api as unknown as DataTableApi).sync(),
    // The props are new on each render: the table syncs after every commit of the Root.
    deps: [props],
  }
}

export const dataTableParts = createParts(dataTablePrimitive, dataTableTags, dataTableRoot)
const Root = dataTableParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(dataTablePrimitive)

/** The instance of the enclosing DataTable.Root. */
export const useDataTableInstance = () => useRootInstance(InstanceContext, 'DataTable')

/** A part with a key of its own, which may be rendered any number of times. */
export function useDataTableKeyedPart(slot: string, props: object, tag: string) {
  const instance = useDataTableInstance()
  const partKey = React.useId()
  return usePart(
    instance,
    slot,
    { partKey, ...(props as Record<string, unknown>) } as UsePartProps,
    tag,
  )
}

/** A cell part: placed in a Row (or the Empty row), whose `row` it reads. */
export function useDataTableCellPart(
  slot: string,
  part: string,
  props: object,
  tag: string,
  row?: DataTableRowPart,
) {
  const instance = useDataTableInstance()
  const own = useDataTableRowContext(part)
  const partKey = React.useId()
  return usePart(
    instance,
    slot,
    { partKey, ...(props as Record<string, unknown>), row: row ?? own } as UsePartProps,
    tag,
  )
}

/**
 * Groups all parts of the data table: a native table, or with `grid` an interactive grid with
 * cell focus. Renders a `<table>` element, followed by the status region.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export const DataTableRoot = function DataTableRoot(
  props: DataTableRoot.Props<any, boolean | undefined>,
) {
  return <Root {...(props as object)} direction={useDirection()} />
} as <Value, Multiple extends boolean | undefined = false>(
  props: DataTableRoot.Props<Value, Multiple> & { ref?: React.Ref<HTMLTableElement> | undefined },
) => React.JSX.Element

type DataTableInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type DataTableOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export interface DataTableRootState {
  /**
   * Whether the table is an interactive grid.
   */
  grid: boolean
  /**
   * Whether rows can be selected.
   */
  selectable: boolean
  /**
   * Whether several rows can be selected.
   */
  multiple: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the body has no rows.
   */
  empty: boolean
  /**
   * Whether a sort is set.
   */
  sorted: boolean
}

export type DataTableRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type DataTableRootChangeEventDetails =
  BaseUIChangeEventDetails<DataTableRootChangeEventReason>

export type DataTableRootSortChangeEventReason = typeof REASONS.triggerPress

export type DataTableRootSortChangeEventDetails =
  BaseUIChangeEventDetails<DataTableRootSortChangeEventReason>

export type DataTableRootHighlightEventDetails = DataTableHighlightDetails

export interface DataTableRootProps<
  Value,
  Multiple extends boolean | undefined = false,
> extends Omit<BaseUIComponentProps<'table', DataTableRootState>, 'value' | 'defaultValue'> {
  /**
   * Whether the table is an interactive grid: `role="grid"`, cell focus, the grid keys and one
   * tab stop. A native table otherwise.
   * @default false
   */
  grid?: boolean | undefined
  /**
   * The current sort: a column and its direction, or `null`. Use when controlled.
   */
  sort?: DataTableSort | undefined
  /**
   * The uncontrolled sort when the table is initially rendered.
   */
  defaultSort?: DataTableSort | undefined
  /**
   * Event handler called when a `DataTable.SortTrigger` is pressed. The app sorts its rows.
   */
  onSortChange?:
    | ((sort: DataTableSort, eventDetails: DataTableRootSortChangeEventDetails) => void)
    | undefined
  /**
   * Whether the sort cycle returns to unsorted after the second direction. With `false` it
   * alternates between the two directions.
   * @default true
   */
  allowUnsorted?: boolean | undefined
  /**
   * The selected rows. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: DataTableInputValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled selected rows when the table is initially rendered.
   */
  defaultValue?: DataTableInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the selection changes, once per gesture.
   */
  onValueChange?:
    | ((
        value: DataTableOutputValue<Value, Multiple>,
        eventDetails: DataTableRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether rows can be selected at all.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * Whether several rows can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * Whether the gesture that would clear the last selected row is refused.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether a press on a selectable row outside its controls selects it. Otherwise a press runs
   * the row's `onAction` in grid mode and does nothing in table mode.
   * @default false
   */
  selectOnPress?: boolean | undefined
  /**
   * Custom comparison logic used to determine if a row value matches a selected value.
   * Defaults to `Object.is` comparison.
   */
  isRowEqualToValue?: ((row: Value, value: Value) => boolean) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Every body row's value in order, rendered or not: for `virtualized`, and for select-all and
   * ranges over rows that are not rendered.
   */
  rows?: readonly Value[] | undefined
  /**
   * Whether the app renders only some body rows (a virtualizer), each with its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether a value of `rows` is disabled, for rows that are not rendered.
   */
  isRowDisabled?: ((row: Value) => boolean) | undefined
  /**
   * Virtualized grid only: called when a key targets a row that is not rendered. Scroll it into
   * view; focus lands on the same column once it mounts.
   */
  onRowHighlighted?:
    | ((row: Value, eventDetails: DataTableRootHighlightEventDetails) => void)
    | undefined
  /**
   * The number of columns the table has, rendered or not. Writes `aria-colcount`, and
   * `aria-colindex` from each cell's `columnIndex`.
   */
  columnCount?: number | undefined
  /**
   * The texts of the status region and the checkboxes. `{column}`, `{name}` and `{count}` are
   * replaced; an empty text is not announced.
   */
  labels?: Partial<DataTableLabels> | undefined
}

export namespace DataTableRoot {
  export type State = DataTableRootState
  export type Props<Value, Multiple extends boolean | undefined = false> = DataTableRootProps<
    Value,
    Multiple
  >
  export type ChangeEventReason = DataTableRootChangeEventReason
  export type ChangeEventDetails = DataTableRootChangeEventDetails
  export type SortChangeEventReason = DataTableRootSortChangeEventReason
  export type SortChangeEventDetails = DataTableRootSortChangeEventDetails
  export type HighlightEventDetails = DataTableRootHighlightEventDetails
}
