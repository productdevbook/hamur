import type {
  ChangeEventDetails,
  GridListMoveDetails,
  TagGroupLabels,
  TagGroupRemoveReason,
} from '@hamur/ui-core'
import type { GridListActionDetails } from '@hamur/ui-dom'
import type { PartProps } from '../internals/primitive.svelte'
import type { TagListTagState } from '../internals/tag-list/types'

export interface TagGroupRootState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the group has no tags. */
  empty: boolean
  /** Whether tags can be selected. */
  selectable: boolean
  /** Whether several tags can be selected. */
  multiple: boolean
  /** Whether a move is pending. */
  moving: boolean
}

export type TagGroupRootChangeEventReason = 'pointer' | 'keyboard'
export type TagGroupRootChangeEventDetails = ChangeEventDetails<TagGroupRootChangeEventReason>
export type TagGroupRootRemoveEventReason = TagGroupRemoveReason
export type TagGroupRootRemoveEventDetails = ChangeEventDetails<TagGroupRootRemoveEventReason>
export type TagGroupRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type TagGroupRootItemMoveEventDetails = ChangeEventDetails<TagGroupRootItemMoveEventReason>
export type TagGroupRootLabels = TagGroupLabels

export interface TagGroupRootProps<Value = any> extends PartProps<TagGroupRootState> {
  /**
   * The selected value. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled selected value when the group is initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the selection changes, once per gesture. */
  onValueChange?: ((value: any, eventDetails: TagGroupRootChangeEventDetails) => void) | undefined
  /**
   * Whether tags can be selected.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * Whether several tags can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether the last selected tag of a `multiple` group cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether a press on a selectable tag selects it. With `false`, a press runs the tag's
   * `onAction`.
   * @default true
   */
  selectOnPress?: boolean | undefined
  /**
   * Custom comparison logic used to determine if a tag value matches the current value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * Event handler called with the values of the tags to remove, in document order: a removal
   * key on a tag (every selected tag when it is selected) or a press on `TagGroup.TagRemove`.
   * Remove them from the tags you render. Without it, nothing is removed.
   */
  onRemove?: ((values: Value[], eventDetails: TagGroupRootRemoveEventDetails) => void) | undefined
  /**
   * Whether tags can be moved by dragging and with Ctrl/Cmd+X then Ctrl/Cmd+V. The app applies
   * the move in `onItemMove`.
   * @default false
   */
  allowMove?: boolean | undefined
  /** Whether a move may happen. */
  canMove?: ((details: GridListMoveDetails<Value>) => boolean) | undefined
  /** Called with a move. Reorder the tags; the group does not reorder itself. */
  onItemMove?:
    | ((
        details: GridListMoveDetails<Value>,
        eventDetails: TagGroupRootItemMoveEventDetails,
      ) => void)
    | undefined
  /**
   * Whether the arrow keys wrap from the last tag to the first and back.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced; an empty
   * text is not announced.
   */
  labels?: Partial<TagGroupLabels> | undefined
}

export interface TagGroupTagState extends TagListTagState {
  /** Whether the tag is selected. */
  selected: boolean
}

export type TagGroupTagActionDetails = GridListActionDetails

export interface TagGroupTagProps extends PartProps<TagGroupTagState> {
  /** A unique value that identifies this tag. */
  value: any
  /** The name the announcements and typeahead read. By default the text of `TagGroup.TagText`. */
  label?: string | undefined
  /**
   * Whether the tag should ignore user interaction. It stays focusable and is never removed,
   * moved or selected.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the tag can be removed by a key or by `TagGroup.TagRemove`.
   * @default true
   */
  removable?: boolean | undefined
  /**
   * Whether the tag can be selected, in a group that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /** Called when the tag is activated: Enter, or a press on a tag that does not select. */
  onAction?: ((eventDetails: GridListActionDetails) => void) | undefined
}

export interface TagGroupTagContentState extends TagGroupTagState {}

export interface TagGroupTagContentProps extends PartProps<TagGroupTagContentState> {}

export interface TagGroupTagTextState extends TagGroupTagState {}

export interface TagGroupTagTextProps extends PartProps<TagGroupTagTextState> {}

export interface TagGroupTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, the group is disabled,
   * or it has no `onRemove`.
   */
  disabled: boolean
}

export interface TagGroupTagRemoveProps extends PartProps<TagGroupTagRemoveState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TagGroupEmptyState {}

export interface TagGroupEmptyProps extends PartProps<TagGroupEmptyState> {}
