import type { ChangeEventDetails, TagGroupLabels, TagGroupRemoveReason } from '@hamur/ui-core'
import type { GridListActionDetails } from '@hamur/ui-dom'
import { tagGroupPrimitive, tagGroupTags } from '@hamur/ui-dom/tag-group'
import { useDirection } from '../direction'
import { hideLabelling, readLabelling } from '../labelledLife'
import { createParts, usePart } from '../primitive'
import type { RootCapability } from '../primitive'
import { tagLife, tagPartLife } from '../tag-list'
import type { TagListTagState } from '../tag-list'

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
export interface TagGroupTagState extends TagListTagState {
  /** Whether the tag is selected. */
  selected: boolean
}
export interface TagGroupTagContentState extends TagGroupTagState {}
export interface TagGroupTagTextState extends TagGroupTagState {}
export interface TagGroupTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, the group is disabled,
   * or it has no `remove` listener.
   */
  disabled: boolean
}
export interface TagGroupEmptyState {}

export type TagGroupRootChangeEventReason = 'pointer' | 'keyboard'
export type TagGroupRootChangeEventDetails = ChangeEventDetails<TagGroupRootChangeEventReason>
export type TagGroupRootRemoveEventReason = TagGroupRemoveReason
export type TagGroupRootRemoveEventDetails = ChangeEventDetails<TagGroupRootRemoveEventReason>
export type TagGroupRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type TagGroupRootItemMoveEventDetails = ChangeEventDetails<TagGroupRootItemMoveEventReason>
export type TagGroupTagActionDetails = GridListActionDetails
export type { TagGroupLabels }

export const TagGroupRootDataAttributes = {
  disabled: 'data-disabled',
  empty: 'data-empty',
  selectable: 'data-selectable',
  multiple: 'data-multiple',
  moving: 'data-moving',
} as const

export const TagGroupTagDataAttributes = {
  selected: 'data-selected',
  highlighted: 'data-highlighted',
  disabled: 'data-disabled',
  removable: 'data-removable',
  moving: 'data-moving',
  dropTarget: 'data-drop-target',
  dragging: 'data-dragging',
} as const

/**
 * The Root takes the text direction from `useDirection()`, reads its name from the author's
 * `aria-label` and `aria-labelledby`, binds once mounted (its Tags have registered) and renders the
 * status region as its next sibling, so its `$el` is the grid.
 */
const root: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, _props, attrs, expose) {
    const status = usePart(instance, 'status', 'div')
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    return {
      attrs: hideLabelling,
      props: (own) => readLabelling(own, attrs),
      element: (next) => void (element = next),
      after: () => [status({}, {})],
    }
  },
}

const parts = createParts(tagGroupPrimitive, tagGroupTags, root, {
  tag: tagLife({ disabled: false, removable: true, selectable: true } as const),
  tagContent: tagPartLife('TagGroup', 'tagContent'),
  tagText: tagPartLife('TagGroup', 'tagText'),
  tagRemove: tagPartLife('TagGroup', 'tagRemove'),
})

/**
 * Groups the tags the app shows: a grid with one row per tag, a group while there are none, with
 * removal through `remove` and Grid List's selection. Renders a `<div>` element, followed by the
 * status region.
 */
export const TagGroupRoot = parts.Root

/**
 * A tag: a row of the group with its one cell (`TagGroup.TagContent`).
 * Renders a `<div>` element.
 */
export const TagGroupTag = parts.Tag

/**
 * The one cell of a tag: its text and its remove button.
 * Renders a `<div>` element.
 */
export const TagGroupTagContent = parts.TagContent

/**
 * The text of a tag: it names the tag. Renders `String(value)` when it has no children.
 * Renders a `<span>` element.
 */
export const TagGroupTagText = parts.TagText

/**
 * A button that removes its tag. Named "Remove" and the tag's text.
 * Renders a `<button>` element.
 */
export const TagGroupTagRemove = parts.TagRemove

/**
 * Content shown while the group has no tags. Renders nothing otherwise. It has no ARIA role.
 * Renders a `<div>` element.
 */
export const TagGroupEmpty = parts.Empty

export const TagGroup = {
  Root: TagGroupRoot,
  Tag: TagGroupTag,
  TagContent: TagGroupTagContent,
  TagText: TagGroupTagText,
  TagRemove: TagGroupTagRemove,
  Empty: TagGroupEmpty,
}
