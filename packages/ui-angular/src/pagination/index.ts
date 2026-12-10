import type {
  ChangeEventDetails,
  PaginationChangeReason,
  PaginationLabels,
  getPaginationValues,
} from '@hamur/ui-core'
import { PaginationCollection } from './collection'
import {
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationNext,
  PaginationPageSize,
  PaginationPrevious,
  PaginationRoot,
  PaginationStatus,
  PaginationValue,
} from './parts'

export {
  PaginationCollection,
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationNext,
  PaginationPageSize,
  PaginationPrevious,
  PaginationRoot,
  PaginationStatus,
  PaginationValue,
}
export type { PaginationCollectionContext } from './collection'
export type {
  PaginationEllipsisState,
  PaginationFirstState,
  PaginationItemState,
  PaginationLastState,
  PaginationNextState,
  PaginationPageSizeState,
  PaginationPreviousState,
  PaginationRootState,
  PaginationStatusState,
  PaginationValueState,
} from './parts'
export type { PaginationLabels }

export interface PaginationControlState {
  /** Whether the control cannot be used: at its bound, or when the pagination is disabled. */
  disabled: boolean
}

export type PaginationRootChangeEventReason = Exclude<PaginationChangeReason, 'none'>
export type PaginationRootChangeEventDetails = ChangeEventDetails<PaginationRootChangeEventReason>
export type PaginationRootPageSizeChangeEventDetails = ChangeEventDetails<'page-size-change'>

/** What the `children` function of `hamurPaginationValue` receives. */
export type PaginationValueValues = ReturnType<typeof getPaginationValues>

/** `valueChange`: the page changes; it runs only when the page differs. */
export interface PaginationValueChangeEvent {
  value: number
  details: PaginationRootChangeEventDetails
}

/** `pageSizeChange`: the page size changes from `hamurPaginationPageSize`. */
export interface PaginationPageSizeChangeEvent {
  pageSize: number
  details: PaginationRootPageSizeChangeEventDetails
}

/** Every part of the pagination, for `imports: [Pagination]`. */
export const Pagination = [
  PaginationRoot,
  PaginationCollection,
  PaginationItem,
  PaginationEllipsis,
  PaginationFirst,
  PaginationPrevious,
  PaginationNext,
  PaginationLast,
  PaginationValue,
  PaginationStatus,
  PaginationPageSize,
] as const
