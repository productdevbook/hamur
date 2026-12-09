import type {
  ChangeEventDetails,
  GridListMoveDetails,
  REASONS,
  TagGroupLabels,
  TagGroupRemoveReason,
} from '@hamur/ui-core'
import {
  TagGroup,
  TagGroupEmpty,
  TagGroupRoot,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from './parts'

export {
  TagGroup,
  TagGroupEmpty,
  TagGroupRoot,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
}
export type {
  TagGroupEmptyState,
  TagGroupRootState,
  TagGroupTagContentState,
  TagGroupTagRemoveState,
  TagGroupTagState,
  TagGroupTagTextState,
} from './parts'

export type { TagGroupLabels }
export type TagGroupRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard
export type TagGroupRootChangeEventDetails = ChangeEventDetails<TagGroupRootChangeEventReason>
export type TagGroupRootRemoveEventReason = TagGroupRemoveReason
export type TagGroupRootRemoveEventDetails = ChangeEventDetails<TagGroupRootRemoveEventReason>
export type TagGroupRootItemMoveEventReason = 'drop' | typeof REASONS.keyboard | typeof REASONS.none
export type TagGroupRootItemMoveEventDetails = ChangeEventDetails<TagGroupRootItemMoveEventReason>

/** `valueChange`: the selection, an array when `multiple`. */
export interface TagGroupValueChangeEvent {
  value: any
  details: TagGroupRootChangeEventDetails
}

/** `itemMove`: the move, for the app to apply to its tags. */
export interface TagGroupItemMoveEvent {
  move: GridListMoveDetails
  details: TagGroupRootItemMoveEventDetails
}
