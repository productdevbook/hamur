import { createComponent, createRenderEffect, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  CompositeChangeEventDetails,
  CompositeChangeReason,
  CompositeMapEntry,
  CompositeOrientation,
} from '@hamur/ui-core'
import { compositePrimitive, compositeTags } from '@hamur/ui-dom/composite'
import type { CompositeApi } from '@hamur/ui-dom/composite'
import type { ModifierKey } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeGridItemSize } from '@hamur/ui-dom/popups/gridNavigation'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const composite: RootCapability = (instance, _options, props) => {
  const direction = useDirection()
  const api = instance.api as CompositeApi
  const write = () => untrack(() => api.setRtl(direction() === 'rtl'))
  write()
  createRenderEffect(direction, write, { defer: true })
  return { props }
}

export const compositeParts = createParts(compositePrimitive, compositeTags, composite)

/**
 * Groups items into one tab stop and moves focus between them with the arrow keys.
 * Renders a `<div>` element.
 */
export function CompositeRoot<Metadata = unknown>(
  props: CompositeRootProps<Metadata>,
): JSX.Element {
  return createComponent(compositeParts.Root, props as never)
}

export interface CompositeRootState {
  /**
   * The orientation of the composite.
   */
  orientation: CompositeOrientation
}

export interface CompositeRootProps<Metadata = unknown>
  extends
    PartProps<CompositeRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The arrow keys that move focus: Left and Right for `'horizontal'`, Up and Down for
   * `'vertical'`, all four for `'both'`.
   * @default 'both'
   */
  orientation?: CompositeOrientation | undefined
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
  itemSizes?: CompositeGridItemSize[] | undefined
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
    | ((index: number, eventDetails: CompositeRoot.ChangeEventDetails) => void)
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
  modifierKeys?: ModifierKey[] | undefined
  /**
   * Called with the registered items, in DOM order, whenever they change.
   */
  onMapChange?: ((map: Map<Element, CompositeRoot.MapEntry<Metadata>>) => void) | undefined
}

export type CompositeRootChangeEventReason = CompositeChangeReason
export type CompositeRootChangeEventDetails = CompositeChangeEventDetails

export namespace CompositeRoot {
  export type State = CompositeRootState
  export type Props<Metadata = unknown> = CompositeRootProps<Metadata>
  export type ChangeEventReason = CompositeRootChangeEventReason
  export type ChangeEventDetails = CompositeRootChangeEventDetails
  export type MapEntry<Metadata = unknown> = CompositeMapEntry<Metadata>
  export type ItemSize = CompositeGridItemSize
  export type Orientation = CompositeOrientation
}
