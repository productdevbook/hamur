import { expect, vi } from 'vitest'

export const items = ['Design', 'Engineering', 'Marketing', 'Sales']

export const visibleCount = 2

export type OverflowListClassNames = Record<'root' | 'item' | 'indicator', string>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

/**
 * The row with two of its four Items showing: each part's classes (as sets, since Angular writes
 * them one by one), the Items past `maxVisibleItems` hidden, and the Indicator, shown only while
 * an Item is hidden, holding the count.
 */
export async function expectOverflowList(classNames: OverflowListClassNames) {
  const [root] = all('overflow-list')
  expect(classesOf(root)).toEqual(sorted(classNames.root))
  await vi.waitFor(() => expect(root.hasAttribute('data-overflowing')).toBe(true))

  const rows = all('overflow-list-item')
  expect(rows.map((row) => row.textContent?.trim())).toEqual(items)
  expect(rows.map(classesOf)).toEqual(rows.map(() => sorted(classNames.item)))
  await vi.waitFor(() =>
    expect(rows.map((row) => row.hasAttribute('hidden'))).toEqual(
      items.map((_, index) => index >= visibleCount),
    ),
  )

  const [indicator] = all('overflow-list-indicator')
  expect(classesOf(indicator)).toEqual(sorted(classNames.indicator))
  expect(indicator.hasAttribute('hidden')).toBe(false)
  expect(indicator.getAttribute('data-hidden-count')).toBe(String(items.length - visibleCount))
  expect(indicator.textContent).toContain(`${items.length - visibleCount} more`)
}

/** The hidden Items, in order, as the app's popup would list them. */
export function hiddenEntries() {
  return [...document.querySelectorAll<HTMLElement>('[data-hidden-entry]')].map((entry) =>
    entry.textContent?.trim(),
  )
}

export async function expectHiddenEntries() {
  await vi.waitFor(() => expect(hiddenEntries()).toEqual(items.slice(visibleCount)))
}
