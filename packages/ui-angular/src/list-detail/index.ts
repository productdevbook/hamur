import type {
  ChangeEventDetails,
  ListDetailStackedChangeEventDetails,
  ListDetailStackedChangeReason,
  ListDetailValueChangeReason,
} from '@hamur/ui-core'
import {
  ListDetailRoot,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
  ListDetailEmpty,
} from './parts'

export {
  ListDetailRoot,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
  ListDetailEmpty,
}
export type {
  ListDetailRootState,
  ListDetailListState,
  ListDetailItemState,
  ListDetailDetailState,
  ListDetailTitleState,
  ListDetailBackState,
  ListDetailEmptyState,
} from './parts'
export type { ListDetailStackedChangeEventDetails }
export type ListDetailStackedChangeEventReason = ListDetailStackedChangeReason
export type ListDetailRootChangeEventReason = ListDetailValueChangeReason
export type ListDetailRootChangeEventDetails = ChangeEventDetails<ListDetailRootChangeEventReason>

/** Every part of the list detail, for `imports: [ListDetail]`. */
export const ListDetail = [
  ListDetailRoot,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
  ListDetailEmpty,
] as const
