import type {
  ChangeEventDetails,
  REASONS,
  TreeCascadeValue,
  TreeDropPosition,
  TreeLabels,
  TreeMoveDetails,
  TreeOrientation,
} from '@hamur/ui-core'
import type { TreeHighlightDetails, TreeLoadChildrenOptions } from '@hamur/ui-dom'

export type { TreeCascadeValue, TreeDropPosition, TreeLabels, TreeMoveDetails, TreeOrientation }

export interface TreeRootActions {
  /** Starts a move of the selected items, or of the focused one. */
  startMove(): void
  /** Drops the moving items at the target; `null` with `inside` is the top level. */
  completeMove(target: unknown, position: TreeDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type TreeRootChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type TreeRootChangeEventDetails = ChangeEventDetails<TreeRootChangeEventReason> & {
  /** The pressed or focused item's value. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}

export type TreeRootExpandedChangeEventDetails = ChangeEventDetails<TreeRootChangeEventReason> & {
  /** The item one toggle opened or closed. */
  item?: unknown
  /** Whether that item opens. */
  open?: boolean | undefined
  /** The items `*` or find-in-page opened together. */
  items?: unknown[] | undefined
}

export type TreeRootItemMoveEventDetails = ChangeEventDetails<
  'drop' | typeof REASONS.pointer | typeof REASONS.keyboard | typeof REASONS.none
>

export type TreeRootHighlightEventDetails = TreeHighlightDetails

/** `valueChange`: an array when `multiple`; with `cascade`, in the `cascadeValue` form. */
export interface TreeValueChangeEvent {
  value: any
  details: TreeRootChangeEventDetails
}

/** `expandedChange`: the values of the open items. */
export interface TreeExpandedChangeEvent {
  value: any[]
  details: TreeRootExpandedChangeEventDetails
}

/** `itemMove`: the move, in terms of the tree after it. */
export interface TreeItemMoveEvent {
  move: TreeMoveDetails
  details: TreeRootItemMoveEventDetails
}

/** `itemHighlighted`: navigation is about to move focus to a row that may not be mounted. */
export interface TreeItemHighlightedEvent {
  value: any
  details: TreeRootHighlightEventDetails
}

/** `loadChildrenError`: `loadChildren` rejected for `item`. */
export interface TreeLoadChildrenErrorEvent {
  item: any
  error: unknown
}

export type TreeLoadChildren = (
  item: any,
  options: TreeLoadChildrenOptions,
) => Promise<readonly any[] | void>
