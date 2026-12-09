import { areColorsEqual } from './color'
import type { ColorFormat } from './color'
import { REASONS } from './events'

/**
 * The pure decisions of ColorSwatchPicker: which item is checked (by parsed equality, so `#F00`
 * checks an item `#ff0000`; `null` or a color no item has checks none), the roving tab stop and
 * the arrow keys of a radio group.
 */

export type ColorSwatchPickerChangeReason =
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.none

export interface ColorSwatchPickerItem {
  value: string
  disabled?: boolean | undefined
}

/**
 * Whether an item's color is the value: equal within `format`'s precision (`hex` by default)
 * after parsing both. `null`, and a string that does not parse, check nothing.
 */
export function isColorSwatchChecked(
  itemValue: string,
  value: string | null | undefined,
  format: ColorFormat = 'hex',
) {
  return value != null && areColorsEqual(itemValue, value, format)
}

export interface ColorSwatchPickerModel {
  /** The index of the checked item; `-1` for none. */
  checkedIndex: number
  /** The index of the item that holds the tab stop: the checked one, else the first enabled. */
  tabStopIndex: number
}

export function getColorSwatchPickerModel(input: {
  value: string | null | undefined
  items: readonly ColorSwatchPickerItem[]
  disabled?: boolean | undefined
  format?: ColorFormat | undefined
}): ColorSwatchPickerModel {
  const { items } = input
  const checkedIndex = items.findIndex((item) =>
    isColorSwatchChecked(item.value, input.value, input.format),
  )
  const enabled = (index: number) => !input.disabled && !items[index].disabled
  const tabStopIndex =
    checkedIndex !== -1 && enabled(checkedIndex)
      ? checkedIndex
      : items.findIndex((_, index) => enabled(index))
  return { checkedIndex, tabStopIndex }
}

/**
 * The item an arrow key moves to and checks, or `null`: Right and Down to the next enabled item,
 * Left and Up to the previous (Left and Right mirrored in RTL), wrapping with `loopFocus`.
 */
export function getColorSwatchPickerKeyDownIndex(options: {
  key: string
  index: number
  items: readonly ColorSwatchPickerItem[]
  rtl: boolean
  loopFocus: boolean
}): number | null {
  const { key, items, rtl } = options
  let direction: number
  if (key === 'ArrowDown' || key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
    direction = 1
  } else if (key === 'ArrowUp' || key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
    direction = -1
  } else {
    return null
  }
  const count = items.length
  let index = options.index
  for (let i = 0; i < count; i += 1) {
    index += direction
    if (index < 0 || index >= count) {
      if (!options.loopFocus) {
        return null
      }
      index = (index + count) % count
    }
    if (!items[index].disabled) {
      return index === options.index ? null : index
    }
  }
  return null
}
