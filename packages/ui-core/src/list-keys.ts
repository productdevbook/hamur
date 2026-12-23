/** The arrow keys of a list whose items are all tab stops, one function for every component with one. */

/** The keys to the previous and to the next item. */
export type ListKeyAxis = readonly [previous: string, next: string]

// A value for each axis, not a name: a component bundles only the keys of its own.
export const VERTICAL_LIST_KEYS: ListKeyAxis = ['ArrowUp', 'ArrowDown']
export const HORIZONTAL_LIST_KEYS: ListKeyAxis = ['ArrowLeft', 'ArrowRight']

/** Whether a list of this axis handles the key, also where it moves nothing. */
export const isListKey = (key: string, axis: ListKeyAxis) =>
  key === 'Home' || key === 'End' || axis.includes(key)

/**
 * The index a key moves focus to from the item at `index` (`-1` for none): the previous and the next
 * item on the axis with no wrap, swapped by `rtl`, Home the first, End the last. With focus on no item
 * both arrows go to the first. `null` for another key, an empty list or no move.
 */
export function getListKeyTarget(
  key: string,
  index: number,
  count: number,
  axis: ListKeyAxis,
  rtl = false,
): number | null {
  const arrow = axis.indexOf(key)
  let next = index
  if (key === 'Home') next = 0
  else if (key === 'End') next = count - 1
  else if (arrow >= 0) next = index < 0 ? 0 : index + (arrow > 0 === rtl ? -1 : 1)
  return next === index || next < 0 || next >= count ? null : next
}
