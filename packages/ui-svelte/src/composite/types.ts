import type {
  CompositeChangeEventDetails,
  CompositeChangeReason,
  CompositeItemState as CoreCompositeItemState,
  CompositeMapEntry,
  CompositeOrientation,
  CompositeRootState as CoreCompositeRootState,
} from '@hamur/ui-core'
import type { ModifierKey } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeGridItemSize } from '@hamur/ui-dom/popups/gridNavigation'
import type { PartProps } from '../internals/primitive.svelte'

export type CompositeRootOrientation = CompositeOrientation
export type CompositeRootState = CoreCompositeRootState
export type CompositeRootChangeEventReason = CompositeChangeReason
export type CompositeRootChangeEventDetails = CompositeChangeEventDetails
export type CompositeRootMapEntry<Metadata = unknown> = CompositeMapEntry<Metadata>
export type CompositeRootItemSize = CompositeGridItemSize
export type CompositeRootModifierKey = ModifierKey
export type CompositeItemState = CoreCompositeItemState

export interface CompositeRootProps<Metadata = unknown> extends PartProps<CompositeRootState> {
  /**
   * The arrow keys that move focus: Left and Right for `'horizontal'`, Up and Down for
   * `'vertical'`, all four for `'both'`.
   * @default 'both'
   */
  orientation?: CompositeRootOrientation | undefined
  /**
   * Whether focus wraps to the other end of the items once an end is reached; in a grid, within
   * the row and the column.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Called when focus wraps, with the index it leaves and the index it would land on. Returns the
   * index to land on.
   */
  onLoop?: ((event: KeyboardEvent, prevIndex: number, nextIndex: number) => number) | undefined
  /**
   * Whether the Home and End keys move focus to the first and last item.
   * @default false
   */
  enableHomeAndEndKeys?: boolean | undefined
  /**
   * The number of columns: the items are a grid of this many columns in DOM order.
   */
  cols?: number | undefined
  /**
   * The size of each item in grid cells, by item index. Read only with `cols`.
   */
  itemSizes?: CompositeRootItemSize[] | undefined
  /**
   * Whether the grid packs `itemSizes` densely, as CSS `grid-auto-flow: dense`.
   * @default false
   */
  dense?: boolean | undefined
  /**
   * The index of the item that holds the tab stop, in DOM order. To render the tab stop
   * initially when uncontrolled, use `defaultHighlightedIndex`.
   */
  highlightedIndex?: number | undefined
  /**
   * The index of the item that initially holds the tab stop, in DOM order. To control it, use
   * `highlightedIndex`.
   * @default 0
   */
  defaultHighlightedIndex?: number | undefined
  /**
   * Called before the tab stop moves to another item.
   */
  onHighlightedIndexChange?:
    | ((index: number, eventDetails: CompositeRootChangeEventDetails) => void)
    | undefined
  /**
   * The indices of the items the keys skip. Replaces the list derived from the items'
   * `disabled` and `focusableWhenDisabled` props.
   */
  disabledIndices?: number[] | undefined
  /**
   * Whether typing a printable character moves focus to the next item whose label starts with
   * the typed text.
   * @default false
   */
  typeahead?: boolean | undefined
  /**
   * Whether the keys the composite handles stop propagating.
   * @default true
   */
  stopEventPropagation?: boolean | undefined
  /**
   * The modifier keys that may be held while an arrow, Home or End key moves focus. Any other
   * held modifier leaves the key alone.
   * @default []
   */
  modifierKeys?: CompositeRootModifierKey[] | undefined
  /**
   * Called with the registered items, in DOM order, whenever they change.
   */
  onMapChange?: ((map: Map<Element, CompositeRootMapEntry<Metadata>>) => void) | undefined
}

export interface CompositeItemProps extends PartProps<CompositeItemState> {
  /**
   * Whether the item is disabled: it gets `aria-disabled` and stays in the tab order unless
   * `focusableWhenDisabled` is `false`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the item remains focusable when disabled. When `false`, a disabled item is skipped by
   * the keys and typeahead and does not take focus on click.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * The item's position among the items, when it differs from the DOM order.
   */
  index?: number | undefined
  /**
   * The text typeahead matches. Defaults to the item's text content.
   */
  label?: string | undefined
  /**
   * Any value, published with the item through the Root's `onMapChange`. Keep it referentially
   * stable.
   */
  metadata?: unknown
}
