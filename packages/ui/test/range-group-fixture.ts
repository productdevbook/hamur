import { expect } from 'vitest'

/** The amounts every framework's test composes: a label, the total, three segments, three items. */
export const groupValue = [30, 20, 10]

export const groupLabels = ['Apps', 'Photos', 'System']

const percent = (share: number) =>
  new Intl.NumberFormat(undefined, { style: 'percent' }).format(share)

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function all(slot: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`)]
}

/**
 * The composed group's markup: each part's classes (as sets, since Angular writes them one by
 * one), the `group` named by its label, the formatted total, one segment as wide as its share and
 * one range element per value, named by its item label, with its formatted share.
 */
export function expectGroup(
  slug: 'meter-group' | 'progress-group',
  role: 'meter' | 'progressbar',
  classNames: Record<
    'root' | 'label' | 'value' | 'track' | 'indicator' | 'item' | 'item-label' | 'item-value',
    string
  >,
) {
  for (const [part, className] of Object.entries(classNames)) {
    const elements = all(part === 'root' ? slug : `${slug}-${part}`)
    expect(elements.length).toBeGreaterThan(0)
    for (const element of elements) expect(sorted(element.className)).toEqual(sorted(className))
  }
  const root = all(slug)[0]
  const label = all(`${slug}-label`)[0]
  expect(root.getAttribute('role')).toBe('group')
  expect(label.id).not.toBe('')
  expect(root.getAttribute('aria-labelledby')).toBe(label.id)
  expect(all(`${slug}-value`)[0].textContent).toBe(percent(0.6))
  expect(all(`${slug}-indicator`).map((indicator) => indicator.style.width)).toEqual([
    '30%',
    '20%',
    '10%',
  ])
  const items = all(`${slug}-item`)
  expect(items.map((item) => item.getAttribute('role'))).toEqual([role, role, role])
  expect(items.map((item) => item.getAttribute('data-index'))).toEqual(['0', '1', '2'])
  expect(items.map((item) => item.getAttribute('aria-valuenow'))).toEqual(['30', '20', '10'])
  items.forEach((item, index) => {
    const itemLabel = item.querySelector<HTMLElement>(`[data-slot="${slug}-item-label"]`)!
    expect(itemLabel.textContent).toBe(groupLabels[index])
    expect(item.getAttribute('aria-labelledby')).toBe(itemLabel.id)
    expect(item.querySelector(`[data-slot="${slug}-item-value"]`)!.textContent).toBe(
      percent(groupValue[index] / 100),
    )
  })
}
