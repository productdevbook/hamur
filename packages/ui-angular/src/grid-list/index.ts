import type {
  ChangeEventDetails,
  GridListDropPosition,
  GridListLabels,
  GridListLayout,
  GridListMoveDetails,
  GridListOrientation,
  REASONS,
} from '@hamur/ui-core'
import type { GridListActionDetails, GridListHighlightDetails } from '@hamur/ui-dom'

export {
  GridList,
  GridListEmpty,
  GridListGroup,
  GridListGroupLabel,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemHandle,
  GridListItemIndicator,
  GridListItemText,
  GridListRoot,
} from './parts'
export type {
  GridListGroupState,
  GridListItemHandleState,
  GridListItemIndicatorState,
  GridListItemState,
  GridListRootState,
} from './parts'

export type {
  GridListActionDetails,
  GridListDropPosition,
  GridListLabels,
  GridListLayout,
  GridListMoveDetails,
  GridListOrientation,
}

export interface GridListRootActions {
  /** Starts a move of the selected rows, or of the focused one. */
  startMove(): void
  /** Drops the moving rows before or after the target; returns whether the move happened. */
  completeMove(target: unknown, position: GridListDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type GridListRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type GridListRootChangeEventDetails = ChangeEventDetails<GridListRootChangeEventReason>

export type GridListRootItemMoveEventDetails = ChangeEventDetails<
  'drop' | typeof REASONS.keyboard | typeof REASONS.none
>

export type GridListRootHighlightEventDetails = GridListHighlightDetails

/** `valueChange`: an array when `multiple`. */
export interface GridListValueChangeEvent {
  value: any
  details: GridListRootChangeEventDetails
}

/** `itemMove`: the move, for the app to apply to its data. */
export interface GridListItemMoveEvent {
  move: GridListMoveDetails
  details: GridListRootItemMoveEventDetails
}

/** `itemHighlighted`: navigation targets a row that may not be mounted. */
export interface GridListItemHighlightedEvent {
  value: any
  details: GridListRootHighlightEventDetails
}
