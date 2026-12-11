import type {
  SortableListActions,
  SortableListChangeEventDetails,
  SortableListChangeEventReason,
  SortableListLabels,
  SortableListOrientation,
} from '@hamur/ui-core'
import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
  SortableListRoot,
} from './parts'

export {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
  SortableListRoot,
}
export type {
  SortableListHandleState,
  SortableListItemState,
  SortableListListState,
  SortableListMoveButtonState,
  SortableListRootState,
} from './parts'
export type { SortableListItemContext } from './sortableListParts'

export type SortableListRootOrientation = SortableListOrientation
export type SortableListRootChangeEventReason = SortableListChangeEventReason
export type SortableListRootChangeEventDetails<Item = any> = SortableListChangeEventDetails<Item>
export type SortableListRootLabels = SortableListLabels
export type SortableListRootActions<Item = any> = SortableListActions<Item>

/** `valueChange`: once per committed move. */
export interface SortableListValueChangeEvent<Item = any> {
  value: readonly Item[]
  details: SortableListRootChangeEventDetails<Item>
}
