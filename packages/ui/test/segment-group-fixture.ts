import { expect, vi } from 'vitest'

export const label = 'View'

export const items = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

export const defaultValue = 'week'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

function segments() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="segment-group-item"]')]
}

/**
 * The composed group with Week chosen: each part's classes (as sets, since Angular writes them one
 * by one), the Root a horizontal `radiogroup` named by the app, the Indicator a presentational
 * child of the Root, and the Items radios Day, Week and Month with Week checked, each followed by
 * its hidden radio input.
 */
export function expectSegmentGroup(classNames: Record<'root' | 'indicator' | 'item', string>) {
  const root = slot('segment-group')
  const indicator = slot('segment-group-indicator')
  expect(sorted(root.getAttribute('class') ?? '')).toEqual(sorted(classNames.root))
  expect(sorted(indicator.getAttribute('class') ?? '')).toEqual(sorted(classNames.indicator))
  expect(root.getAttribute('role')).toBe('radiogroup')
  expect(root.getAttribute('aria-label')).toBe(label)
  expect(root.getAttribute('aria-orientation')).toBe('horizontal')
  expect(root.getAttribute('data-orientation')).toBe('horizontal')
  expect(indicator.parentElement).toBe(root)
  expect(indicator.getAttribute('role')).toBe('presentation')
  expect(indicator.getAttribute('data-activation-direction')).toBe('none')
  const elements = segments()
  expect(elements.map((item) => sorted(item.getAttribute('class') ?? ''))).toEqual(
    items.map(() => sorted(classNames.item)),
  )
  expect(elements.map((item) => item.textContent)).toEqual(items.map((item) => item.label))
  expect(elements.map((item) => item.getAttribute('role'))).toEqual(['radio', 'radio', 'radio'])
  expect(elements.map((item) => item.getAttribute('aria-checked'))).toEqual([
    'false',
    'true',
    'false',
  ])
  expect(elements.map((item) => item.hasAttribute('data-checked'))).toEqual([false, true, false])
  expect(
    elements.map((item) => (item.nextElementSibling as HTMLInputElement | null)?.type),
  ).toEqual(['radio', 'radio', 'radio'])
}

/** A press on Month checks it and unchecks Week. */
export async function expectPressSelects(press: (action: () => void) => unknown = (a) => a()) {
  const [, week, month] = segments()
  await press(() => month.click())
  await vi.waitFor(() => expect(month.getAttribute('aria-checked')).toBe('true'))
  expect(month.hasAttribute('data-checked')).toBe(true)
  expect(week.getAttribute('aria-checked')).toBe('false')
  expect(week.hasAttribute('data-checked')).toBe(false)
}
