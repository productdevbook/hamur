import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  GridListMoveDetails,
  TagGroupLabels,
  TagGroupRemoveReason,
} from '@hamur/ui-core'
import { tagGroupPrimitive, tagGroupTags } from '@hamur/ui-dom/tag-group'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

/** The status region, rendered as the Root's next sibling. */
const status: RootCapability = (_instance, _options, props) => ({
  props,
  after: () => createComponent(tagGroupParts.Status, {}),
})

export const tagGroupParts = createParts(tagGroupPrimitive, tagGroupTags, status, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
})

/**
 * Groups the tags the app shows: a grid with one row per tag, a group while there are none, with
 * removal through `onRemove` and Grid List's selection. Renders a `<div>` element, followed by
 * the status region.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export function TagGroupRoot<Value = any, Multiple extends boolean | undefined = false>(
  props: TagGroupRootProps<Value, Multiple>,
): JSX.Element {
  return createComponent(tagGroupParts.Root, props as never)
}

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

export type TagGroupRootChangeEventReason = 'pointer' | 'keyboard'
export type TagGroupRootChangeEventDetails = CoreChangeEventDetails<TagGroupRootChangeEventReason>
export type TagGroupRootRemoveEventReason = TagGroupRemoveReason
export type TagGroupRootRemoveEventDetails = CoreChangeEventDetails<TagGroupRootRemoveEventReason>
export type TagGroupRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type TagGroupRootItemMoveEventDetails =
  CoreChangeEventDetails<TagGroupRootItemMoveEventReason>

export interface TagGroupRootProps<Value = any, Multiple extends boolean | undefined = false>
  extends
    PartProps<TagGroupRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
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
  export type Props<Value = any, Multiple extends boolean | undefined = false> = TagGroupRootProps<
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
