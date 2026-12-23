/** The keys that move focus along a row of links. */
export const LINK_ROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End'])

/**
 * The entry a key moves focus to from the entry at `index`: Right the
 * next and Left the previous, swapped right to left, with no wrap; Home the first, End the last.
 * `null` for another key, focus on no entry, or no move.
 */
export function getLinkRowKeyTarget(
  key: string,
  index: number,
  count: number,
  rtl: boolean,
): number | null {
  if (index < 0 || index >= count) return null
  let next: number
  switch (key) {
    case 'ArrowRight':
      next = index + (rtl ? -1 : 1)
      break
    case 'ArrowLeft':
      next = index + (rtl ? 1 : -1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return null
  }
  return next < 0 || next >= count || next === index ? null : next
}
