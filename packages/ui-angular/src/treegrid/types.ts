import type {
  ChangeEventDetails,
  DataTableSort,
  DataTableSortDirection,
  REASONS,
  TreeRow,
  TreegridLabels,
} from '@hamur/ui-core'
import type {
  TreegridActionDetails,
  TreegridExpandedChangeExtra,
  TreegridHighlightDetails,
  TreegridLoadChildrenOptions,
} from '@hamur/ui-dom'

export type {
  DataTableSort,
  DataTableSortDirection,
  TreeRow,
  TreegridActionDetails,
  TreegridLabels,
  TreegridLoadChildrenOptions,
}

export type TreegridRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type TreegridRootChangeEventDetails = ChangeEventDetails<TreegridRootChangeEventReason>

export type TreegridRootExpandedChangeEventDetails =
  ChangeEventDetails<TreegridRootChangeEventReason> & TreegridExpandedChangeExtra

export type TreegridRootSortChangeEventReason = typeof REASONS.triggerPress

export type TreegridRootSortChangeEventDetails =
  ChangeEventDetails<TreegridRootSortChangeEventReason>

export type TreegridRootHighlightEventDetails = TreegridHighlightDetails

/** `valueChange`: an array when `multiple`. */
export interface TreegridValueChangeEvent {
  value: any
  details: TreegridRootChangeEventDetails
}

/** `expandedChange`: the expanded items. */
export interface TreegridExpandedChangeEvent {
  value: any[]
  details: TreegridRootExpandedChangeEventDetails
}

/** `sortChange`: the sort a SortTrigger press asks for. The app orders its items. */
export interface TreegridSortChangeEvent {
  value: DataTableSort
  details: TreegridRootSortChangeEventDetails
}

/** `rowHighlighted`: a key targets a row that is not rendered. */
export interface TreegridRowHighlightedEvent {
  value: any
  details: TreegridRootHighlightEventDetails
}

/** `loadChildrenError`: `loadChildren` rejected for `item`. */
export interface TreegridLoadChildrenErrorEvent {
  item: any
  error: unknown
}
