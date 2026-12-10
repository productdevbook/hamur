import { createComponent, createEffect, createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  DataTableLabels,
  DataTableSort,
} from '@hamur/ui-core'
import { createVirtualizerHost } from '@hamur/ui-dom'
import type { DataTableHighlightDetails } from '@hamur/ui-dom'
import { dataTablePrimitive, dataTableTags } from '@hamur/ui-dom/data-table-primitive'
import type { DataTableApi, DataTableView } from '@hamur/ui-dom/data-table-primitive'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { VirtualizerHostProvider } from '../virtualizer/context'

const selectValue = (state: DataTableView) => state.value
const selectSort = (state: DataTableView) => state.sort
const selectRevision = (state: DataTableView) => state.revision

/**
 * The Root shares its Virtualizer registry with a `Virtualizer` among its children, renders the
 * status region after the table, and syncs the table after every commit of the Root.
 */
const dataTableRoot: RootCapability = (instance, options, props) => {
  const api = instance.api as unknown as DataTableApi
  const value = useSelect(instance, selectValue)
  const sort = useSelect(instance, selectSort)
  const revision = useSelect(instance, selectRevision)
  const host = createVirtualizerHost({
    componentName: 'DataTable',
    itemAria: 'none',
    layout: 'table',
    registry: api.virtualizer,
  })
  const state = createMemo(() => ({
    collection: (options.rows ?? EMPTY_ARRAY) as readonly unknown[],
    groups: null,
    activeItem: null,
    columns: null,
  }))
  createEffect(
    () =>
      [
        value(),
        sort(),
        revision(),
        options.grid,
        options.selectable,
        options.multiple,
        options.disabled,
        options.disallowEmptySelection,
        options.selectOnPress,
        options.allowUnsorted,
        options.isRowEqualToValue,
        options.isRowDisabled,
        options.rows,
        options.virtualized,
        options.columnCount,
        options.labels,
        props['aria-label'],
        props['aria-labelledby'],
      ] as const,
    () => untrack(() => api.sync()),
  )
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(VirtualizerHostProvider, {
          host,
          state,
          get children() {
            return props.children
          },
        })
      },
    }),
    after: () => createComponent(parts.Status, {}),
  }
}

export const parts = createParts(dataTablePrimitive, dataTableTags, dataTableRoot, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
})

/**
 * Groups all parts of the data table: a native table, or with `grid` an interactive grid with
 * cell focus. Renders a `<table>` element, followed by the status region.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRoot<Value = any, Multiple extends boolean | undefined = false>(
  props: DataTableRootProps<Value, Multiple>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}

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

export type DataTableRootChangeEventReason = 'pointer' | 'keyboard'

export type DataTableRootChangeEventDetails = CoreChangeEventDetails<DataTableRootChangeEventReason>

export type DataTableRootSortChangeEventReason = 'trigger-press'

export type DataTableRootSortChangeEventDetails =
  CoreChangeEventDetails<DataTableRootSortChangeEventReason>

export type DataTableRootHighlightEventDetails = DataTableHighlightDetails

export interface DataTableRootProps<Value = any, Multiple extends boolean | undefined = false>
  extends
    PartProps<DataTableRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLTableElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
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
  export type Props<Value = any, Multiple extends boolean | undefined = false> = DataTableRootProps<
    Value,
    Multiple
  >
  export type ChangeEventReason = DataTableRootChangeEventReason
  export type ChangeEventDetails = DataTableRootChangeEventDetails
  export type SortChangeEventReason = DataTableRootSortChangeEventReason
  export type SortChangeEventDetails = DataTableRootSortChangeEventDetails
  export type HighlightEventDetails = DataTableRootHighlightEventDetails
}
