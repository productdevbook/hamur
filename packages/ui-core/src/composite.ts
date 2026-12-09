import type { ChangeEventDetails } from './events'
import type { Props } from './props'

export type CompositeOrientation = 'horizontal' | 'vertical' | 'both'

/** Why the tab stop of a composite moved. */
export type CompositeChangeReason = 'keyboard' | 'focus-in' | 'none'

export type CompositeChangeEventDetails = ChangeEventDetails<CompositeChangeReason>

/** What a `Composite.Item` registers with its Root. */
export interface CompositeItemMetadata {
  disabled: boolean
  focusableWhenDisabled: boolean
}

/** The entry of a registered item in the map `onMapChange` publishes. */
export interface CompositeMapEntry<Metadata = unknown> extends CompositeItemMetadata {
  index: number
  metadata: Metadata | undefined
}

export interface CompositeRootState {
  orientation: CompositeOrientation
}

export interface CompositeItemState {
  disabled: boolean
  focusable: boolean
  orientation: CompositeOrientation
}

/** An item that is disabled and not focusable when disabled: the keys skip it. */
export function isCompositeItemSkipped(item: CompositeItemMetadata) {
  return item.disabled && !item.focusableWhenDisabled
}

/** The indices of the items the keys, typeahead and the tab stop skip. */
export function getCompositeDisabledIndices(
  items: Iterable<CompositeItemMetadata & { index: number }>,
) {
  const output: number[] = []
  for (const item of items) {
    if (isCompositeItemSkipped(item)) {
      output.push(item.index)
    }
  }
  return output
}

export function getCompositeRootState(orientation: CompositeOrientation): CompositeRootState {
  return { orientation }
}

export function getCompositeItemState(options: {
  disabled: boolean
  focusableWhenDisabled: boolean
  orientation: CompositeOrientation
}): CompositeItemState {
  return {
    disabled: options.disabled,
    focusable: options.focusableWhenDisabled,
    orientation: options.orientation,
  }
}

/**
 * The tab stop of an item: `0` on the highlighted item unless the keys skip it, so a group whose
 * every item is skipped leaves the tab order.
 */
export function getCompositeItemTabIndex(options: {
  index: number
  highlightedIndex: number
  disabled: boolean
  focusableWhenDisabled: boolean
}) {
  return options.index === options.highlightedIndex && !isCompositeItemSkipped(options) ? 0 : -1
}

/**
 * `aria-disabled` on a disabled item, never the native attribute, and a prevented `mousedown` on a
 * skipped one so a click does not focus it.
 */
export function getCompositeItemDisabledProps(item: CompositeItemMetadata): Props {
  return {
    'aria-disabled': item.disabled ? 'true' : undefined,
    onMouseDown: isCompositeItemSkipped(item)
      ? (event: { preventDefault(): void }) => event.preventDefault()
      : undefined,
  }
}

export function isCompositeGridCols(cols: unknown): cols is number {
  return typeof cols === 'number' && Number.isInteger(cols) && cols > 0
}

export const COMPOSITE_COLS_WARNING =
  'Composite: `cols` must be a positive integer, so it is ignored and the Root navigates its ' +
  'items as a flat list. Pass the number of columns of the grid, such as `cols={3}`.'

export const COMPOSITE_GRID_PROPS_WITHOUT_COLS_WARNING =
  'Composite: `itemSizes` and `dense` describe a grid, so they are ignored without `cols`. Pass ' +
  'the number of columns as `cols`, or remove them.'

export function getCompositeItemSizesWarning(sizes: number, items: number) {
  return (
    `Composite: \`itemSizes\` has ${sizes} entries for ${items} items, so the items without a ` +
    'size are one cell. Give one `{ width, height }` per item, in item order.'
  )
}
