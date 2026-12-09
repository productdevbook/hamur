'use client'
import * as React from 'react'
import type { GridListMoveDetails, TagGroupLabels, TagGroupRemoveReason } from '@hamur/ui-core'
import { tagGroupPrimitive, tagGroupTags } from '@hamur/ui-dom/tag-group'
import { createParts } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { useDirection } from '../../internals/direction-context/DirectionContext'

/** The status region, rendered as the Root's next sibling. */
const status: RootCapability = (_instance, _options, props) => ({
  props,
  after: <tagGroupParts.Status />,
})

export const tagGroupParts = createParts(tagGroupPrimitive, tagGroupTags, status)
const Root = tagGroupParts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups the tags the app shows: a grid with one row per tag, a group while there are none, with
 * removal through `onRemove` and Grid List's selection. Renders a `<div>` element, followed by
 * the status region.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export const TagGroupRoot = function TagGroupRoot(
  props: TagGroupRoot.Props<any, boolean | undefined>,
) {
  return <Root {...(props as object)} direction={useDirection()} />
} as <Value, Multiple extends boolean | undefined = false>(
  props: TagGroupRoot.Props<Value, Multiple> & { ref?: React.Ref<HTMLDivElement> | undefined },
) => React.JSX.Element

type TagGroupInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type TagGroupOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export interface TagGroupRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the group has no tags.
   */
  empty: boolean
  /**
   * Whether tags can be selected.
   */
  selectable: boolean
  /**
   * Whether several tags can be selected.
   */
  multiple: boolean
  /**
   * Whether a move is pending.
   */
  moving: boolean
}

export type TagGroupRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard
export type TagGroupRootChangeEventDetails = BaseUIChangeEventDetails<TagGroupRootChangeEventReason>
export type TagGroupRootRemoveEventReason = TagGroupRemoveReason
export type TagGroupRootRemoveEventDetails = BaseUIChangeEventDetails<TagGroupRootRemoveEventReason>
export type TagGroupRootItemMoveEventReason = 'drop' | typeof REASONS.keyboard | typeof REASONS.none
export type TagGroupRootItemMoveEventDetails =
  BaseUIChangeEventDetails<TagGroupRootItemMoveEventReason>

export interface TagGroupRootProps<
  Value,
  Multiple extends boolean | undefined = false,
> extends Omit<BaseUIComponentProps<'div', TagGroupRootState>, 'value' | 'defaultValue'> {
  /**
   * The selected value. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: TagGroupInputValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled selected value when the group is initially rendered.
   */
  defaultValue?: TagGroupInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the selection changes, once per gesture.
   */
  onValueChange?:
    | ((
        value: TagGroupOutputValue<Value, Multiple>,
        eventDetails: TagGroupRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether tags can be selected.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * Whether several tags can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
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
  /**
   * Whether a move may happen.
   */
  canMove?: ((details: GridListMoveDetails<Value>) => boolean) | undefined
  /**
   * Called with a move. Reorder the tags; the group does not reorder itself.
   */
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

export namespace TagGroupRoot {
  export type State = TagGroupRootState
  export type Props<Value, Multiple extends boolean | undefined = false> = TagGroupRootProps<
    Value,
    Multiple
  >
  export type ChangeEventReason = TagGroupRootChangeEventReason
  export type ChangeEventDetails = TagGroupRootChangeEventDetails
  export type RemoveEventReason = TagGroupRootRemoveEventReason
  export type RemoveEventDetails = TagGroupRootRemoveEventDetails
  export type ItemMoveEventReason = TagGroupRootItemMoveEventReason
  export type ItemMoveEventDetails = TagGroupRootItemMoveEventDetails
  export type Labels = TagGroupLabels
}
