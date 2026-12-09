import type {
  ChangeEventDetails,
  DataTableLabels,
  DataTableSort,
  DataTableSortDirection,
  REASONS,
} from '@hamur/ui-core'
import type { DataTableActionDetails, DataTableHighlightDetails } from '@hamur/ui-dom'

export type { DataTableActionDetails, DataTableLabels, DataTableSort, DataTableSortDirection }

export type DataTableRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type DataTableRootChangeEventDetails = ChangeEventDetails<DataTableRootChangeEventReason>

export type DataTableRootSortChangeEventReason = typeof REASONS.triggerPress

export type DataTableRootSortChangeEventDetails =
  ChangeEventDetails<DataTableRootSortChangeEventReason>

export type DataTableRootHighlightEventDetails = DataTableHighlightDetails

/** `valueChange`: an array when `multiple`. */
export interface DataTableValueChangeEvent {
  value: any
  details: DataTableRootChangeEventDetails
}

/** `sortChange`: the sort a SortTrigger press asks for. The app sorts its rows. */
export interface DataTableSortChangeEvent {
  value: DataTableSort
  details: DataTableRootSortChangeEventDetails
}

/** `rowHighlighted`: a key targets a row that is not rendered. */
export interface DataTableRowHighlightedEvent {
  value: any
  details: DataTableRootHighlightEventDetails
}

export interface DataTableCheckboxState {
  /** Whether the checkbox is ticked. */
  checked: boolean
  /** Whether some but not all rows are selected (the select-all checkbox only). */
  indeterminate: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
