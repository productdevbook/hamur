/**
 * The pure decisions of AlphabetIndex: the defaults, the texts, the letter under the pointer, the
 * letter a press on an empty one goes to and the development warning. Which section is active is
 * `active-section.ts`. Nothing here reads the DOM.
 */

export const ALPHABET_INDEX_DEFAULTS = {
  value: null as string | null,
}

/** The Bubble's custom property: the px from the List's top to the middle of the shown letter. */
export const ALPHABET_INDEX_ITEM_CENTER = '--alphabet-index-item-center'

export interface AlphabetIndexLabels {
  /** The name of the List. */
  list: string
}

export const DEFAULT_ALPHABET_INDEX_LABELS: AlphabetIndexLabels = {
  list: 'Alphabetical index',
}

export function getAlphabetIndexLabels(
  labels: Partial<AlphabetIndexLabels> | undefined,
): AlphabetIndexLabels {
  return { list: labels?.list ?? DEFAULT_ALPHABET_INDEX_LABELS.list }
}

export interface AlphabetIndexBox {
  readonly top: number
  readonly height: number
}

/**
 * The index of the letter at `position` on the block axis: the nearest one, so a pointer above the
 * first or below the last stays on it, and of two as near the first. A letter that is not laid out
 * has no height and is left out; `-1` when none is left.
 */
export function getAlphabetIndexItemAt(position: number, boxes: readonly AlphabetIndexBox[]) {
  let nearest = -1
  let shortest = Number.POSITIVE_INFINITY
  boxes.forEach(({ top, height }, index) => {
    if (height <= 0) return
    const distance = Math.max(top - position, position - (top + height), 0)
    if (distance < shortest) {
      nearest = index
      shortest = distance
    }
  })
  return nearest
}

/**
 * The letter a pointer on the letter at `index` arrives at: itself, else the next enabled one, else
 * the previous. `-1` when every letter is empty.
 */
export function resolveAlphabetIndexItem(index: number, disabled: readonly boolean[]) {
  if (index < 0) return -1
  const next = disabled.indexOf(false, index)
  return next === -1 ? disabled.lastIndexOf(false, index) : next
}

export function getAlphabetIndexSectionWarning(value: string) {
  return (
    `AlphabetIndex: the Item "${value}" is enabled but no Section has that value, so pressing it goes ` +
    `nowhere. Render <AlphabetIndex.Section value="${value}">, give a Virtualizer inside the Root a ` +
    'group with that key, or pass `disabled` to the Item.'
  )
}
