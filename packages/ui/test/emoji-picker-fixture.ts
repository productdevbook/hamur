import { expect, vi } from 'vitest'

export const data = {
  locale: 'en',
  version: 15,
  groups: [
    { id: 'smileys-emotion', label: 'Smileys' },
    { id: 'animals-nature', label: 'Animals' },
  ],
  emojis: [
    { emoji: '😀', name: 'grinning face', tags: ['smile'], group: 'smileys-emotion', version: 1 },
    {
      emoji: '😂',
      name: 'face with tears of joy',
      tags: ['laugh'],
      group: 'smileys-emotion',
      version: 1,
    },
    { emoji: '🐶', name: 'dog face', tags: ['pet'], group: 'animals-nature', version: 1 },
  ],
}

export const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

export type EmojiPickerClassNames = Record<
  | 'root'
  | 'search'
  | 'searchClear'
  | 'categories'
  | 'category'
  | 'viewport'
  | 'empty'
  | 'list'
  | 'groupLabel'
  | 'row'
  | 'item'
  | 'activeEmoji'
  | 'skinTone'
  | 'skinToneItem',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function slots(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

async function items() {
  await vi.waitFor(() => expect(slots('emoji-picker-item')).not.toHaveLength(0))
  return slots('emoji-picker-item')
}

/**
 * The picker once its data is in: the Root, the search with no clear button yet, the categories
 * named after their groups, the viewport holding a grid of the three emoji in two named groups,
 * and the footer's preview and six skin tones with the first one chosen.
 */
export async function expectPicker(classNames: EmojiPickerClassNames) {
  const cells = await items()
  const root = slot('emoji-picker')!
  expect(classesOf(root)).toEqual(sorted(classNames.root))
  const search = slot('emoji-picker-search') as HTMLInputElement
  expect(search.tagName).toBe('INPUT')
  expect(search.type).toBe('search')
  expect(classesOf(search)).toEqual(sorted(classNames.search))
  expect(slot('emoji-picker-search-clear')).toBeNull()

  const categories = slot('emoji-picker-categories')!
  expect(categories.getAttribute('role')).toBe('toolbar')
  expect(classesOf(categories)).toEqual(sorted(classNames.categories))
  const buttons = slots('emoji-picker-category')
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['Smileys', 'Animals'])
  expect(buttons.map(classesOf)).toEqual(buttons.map(() => sorted(classNames.category)))

  expect(classesOf(slot('emoji-picker-viewport')!)).toEqual(sorted(classNames.viewport))
  const list = slot('emoji-picker-list')!
  expect(list.getAttribute('role')).toBe('grid')
  expect(classesOf(list)).toEqual(sorted(classNames.list))
  const labels = slots('emoji-picker-group-label')
  expect(labels.map((label) => label.textContent)).toEqual(['Smileys', 'Animals'])
  expect(labels.map(classesOf)).toEqual(labels.map(() => sorted(classNames.groupLabel)))
  expect(slots('emoji-picker-group').map((group) => group.getAttribute('role'))).toEqual([
    'rowgroup',
    'rowgroup',
  ])
  const rows = slots('emoji-picker-row')
  expect(rows.map((row) => row.getAttribute('role'))).toEqual(['row', 'row'])
  expect(rows.map(classesOf)).toEqual(rows.map(() => sorted(classNames.row)))

  expect(cells.map((cell) => cell.textContent)).toEqual(['😀', '😂', '🐶'])
  expect(cells.map((cell) => cell.getAttribute('aria-label'))).toEqual([
    'grinning face',
    'face with tears of joy',
    'dog face',
  ])
  expect(cells.map((cell) => cell.getAttribute('role'))).toEqual([
    'gridcell',
    'gridcell',
    'gridcell',
  ])
  expect(cells.map(classesOf)).toEqual(cells.map(() => sorted(classNames.item)))
  expect(classesOf(slot('emoji-picker-active-emoji')!)).toEqual(sorted(classNames.activeEmoji))

  const group = slot('emoji-picker-skin-tone')!
  expect(group.getAttribute('role')).toBe('radiogroup')
  expect(classesOf(group)).toEqual(sorted(classNames.skinTone))
  const radios = slots('emoji-picker-skin-tone-item')
  expect(radios.map((radio) => radio.getAttribute('data-tone'))).toEqual([...tones])
  expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
    'true',
    'false',
    'false',
    'false',
    'false',
    'false',
  ])
  expect(radios.map(classesOf)).toEqual(radios.map(() => sorted(classNames.skinToneItem)))
}

/** A press on the third emoji of a `selectable` picker marks it and no other as selected. */
export async function expectSelection(act: (action: () => void) => unknown = (a) => a()) {
  const cells = await items()
  expect(cells.map((cell) => cell.getAttribute('aria-selected'))).toEqual([
    'false',
    'false',
    'false',
  ])
  expect(cells.map((cell) => cell.hasAttribute('data-selected'))).toEqual([false, false, false])
  await act(() => cells[2].click())
  await vi.waitFor(() => expect(cells[2].hasAttribute('data-selected')).toBe(true))
  expect(cells.map((cell) => cell.getAttribute('aria-selected'))).toEqual([
    'false',
    'false',
    'true',
  ])
  expect(cells.map((cell) => cell.hasAttribute('data-selected'))).toEqual([false, false, true])
}

/** "dog" keeps the dog and shows the clear button, which empties the search and brings the rest back. */
export async function expectSearch(
  classNames: EmojiPickerClassNames,
  act: (action: () => void) => unknown = (a) => a(),
) {
  await items()
  const search = slot('emoji-picker-search') as HTMLInputElement
  await act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(search, 'dog')
    search.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'g' }),
    )
  })
  await vi.waitFor(() =>
    expect(slots('emoji-picker-item').map((cell) => cell.textContent)).toEqual(['🐶']),
  )
  const clear = slot('emoji-picker-search-clear')!
  expect(clear.tagName).toBe('BUTTON')
  expect(classesOf(clear)).toEqual(sorted(classNames.searchClear))
  await act(() => clear.click())
  await vi.waitFor(() => expect(slots('emoji-picker-item')).toHaveLength(3))
  expect(search.value).toBe('')
  expect(slot('emoji-picker-search-clear')).toBeNull()
}
