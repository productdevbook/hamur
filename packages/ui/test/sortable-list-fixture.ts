import { expect, vi } from 'vitest'

export const label = 'Fruits'

export const items = ['Apples', 'Bananas', 'Cherries']

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

const all = (name: string, within: ParentNode = document) => [
  ...within.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
]

const names = () => all('sortable-list-item').map((item) => item.textContent?.trim())

export interface SortableListClassNames {
  root: string
  list: string
  item: string
  handle: string
  moveButton: string
  icon: string
  vertical: string
  horizontal: string
  moveHorizontal: string
}

/**
 * Three fruits, each Item holding a Handle and "previous" and "next" MoveButtons with no content
 * of their own: the classes of every part (as sets, since Angular writes them one by one), the List
 * named and ordered, and each Handle and MoveButton named by the headless part, with no visible text
 * and two icons, the vertical one hidden in a row and the horizontal one shown only there.
 */
export async function expectSortableList(classNames: SortableListClassNames) {
  const root = all('sortable-list')[0]
  expect(classesOf(root)).toEqual(sorted(classNames.root))

  const list = all('sortable-list-list')[0]
  expect(list.tagName).toBe('OL')
  expect(classesOf(list)).toEqual(sorted(classNames.list))
  expect(list.getAttribute('aria-label')).toBe(label)
  expect(list.parentElement).toBe(root)

  const rows = all('sortable-list-item')
  expect(rows.map((row) => row.tagName)).toEqual(items.map(() => 'LI'))
  expect(rows.map(classesOf)).toEqual(items.map(() => sorted(classNames.item)))
  expect(rows.map((row) => row.getAttribute('data-index'))).toEqual(['0', '1', '2'])

  const handles = rows.map((row) => all('sortable-list-handle', row))
  expect(handles.map((found) => found.length)).toEqual([1, 1, 1])
  const handle = handles.map(([found]) => found)
  expect(handle.map((button) => button.tagName)).toEqual(items.map(() => 'BUTTON'))
  expect(handle.map(classesOf)).toEqual(items.map(() => sorted(classNames.handle)))
  await vi.waitFor(() =>
    expect(handle.map((button) => button.getAttribute('aria-label'))).toEqual(
      items.map((item) => `Reorder ${item}`),
    ),
  )
  expect(handle.map((button) => button.textContent?.trim())).toEqual(items.map(() => ''))
  for (const button of handle) {
    const icons = [...button.querySelectorAll('svg')]
    expect(icons.map(classesOf)).toEqual([
      sorted(`${classNames.icon} ${classNames.vertical}`),
      sorted(`${classNames.icon} ${classNames.horizontal}`),
    ])
    expect(icons.map((icon) => icon.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
    expect(icons.map((icon) => icon.querySelectorAll('circle').length)).toEqual([6, 6])
  }

  const moves = rows.map((row) => all('sortable-list-move-button', row))
  expect(moves.map((found) => found.map((button) => button.getAttribute('data-to')))).toEqual(
    items.map(() => ['previous', 'next']),
  )
  for (const button of moves.flat()) {
    expect(button.tagName).toBe('BUTTON')
    expect(classesOf(button)).toEqual(sorted(classNames.moveButton))
    const icons = [...button.querySelectorAll('svg')]
    expect(icons.map(classesOf)).toEqual([
      sorted(`${classNames.icon} ${classNames.vertical}`),
      sorted(`${classNames.icon} ${classNames.moveHorizontal}`),
    ])
    expect(icons.map((icon) => icon.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
    expect(button.textContent?.trim()).toBe('')
  }
  await vi.waitFor(() =>
    expect(moves.map((found) => found.map((button) => button.getAttribute('aria-label')))).toEqual(
      items.map((item) => [`Move ${item} up`, `Move ${item} down`]),
    ),
  )
  expect(moves[0][0].getAttribute('aria-disabled')).toBe('true')
  expect(moves[0][1].hasAttribute('aria-disabled')).toBe(false)
}

/** A press on "Move Apples down" puts Apples after Bananas. */
export async function expectPressMoves(press: (action: () => void) => unknown = (a) => a()) {
  const down = document.querySelector<HTMLElement>('[aria-label="Move Apples down"]')!
  expect(names()).toEqual(items)
  await press(() => down.click())
  await vi.waitFor(() => expect(names()).toEqual(['Bananas', 'Apples', 'Cherries']))
}
