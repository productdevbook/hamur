import type {
  RepeaterActions,
  RepeaterChangeEventDetails,
  RepeaterChangeEventReason,
  RepeaterLabels,
} from '@hamur/ui-core'
import {
  Repeater,
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterRoot,
  RepeaterUndo,
} from './parts'

export {
  Repeater,
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterRoot,
  RepeaterUndo,
}
export type {
  RepeaterAddState,
  RepeaterHandleState,
  RepeaterItemState,
  RepeaterListState,
  RepeaterMoveButtonState,
  RepeaterRemoveState,
  RepeaterRootState,
  RepeaterUndoState,
} from './parts'

export type RepeaterRootChangeEventReason = RepeaterChangeEventReason
export type RepeaterRootChangeEventDetails<Item = any> = RepeaterChangeEventDetails<Item>
export type RepeaterRootLabels = RepeaterLabels
export type RepeaterRootActions<Item = any> = RepeaterActions<Item>

export interface RepeaterValueChangeEvent<Item = any> {
  value: readonly Item[]
  details: RepeaterRootChangeEventDetails<Item>
}
