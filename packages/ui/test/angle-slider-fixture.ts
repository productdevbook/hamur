import { expect } from 'vitest'

/** The dial every framework's test composes: a label, an indicator, these markers, a value, a thumb. */
export const dialMarkers = [0, 90, 180, 270]

export const dialValue = 90

const format = (unitDisplay: 'narrow' | 'long') =>
  new Intl.NumberFormat(undefined, { style: 'unit', unit: 'degree', unitDisplay }).format(dialValue)

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function all(slot: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`)]
}

/**
 * The composed dial's markup: each part's classes (as sets, since Angular writes them one by one),
 * the `group` named by its label, the range input inside the thumb with the value text, the
 * formatted value, the thumb on the rim at 90°, the angle variable, and the markers filled up to
 * the value.
 */
export function expectDial(
  classNames: Record<
    'root' | 'label' | 'control' | 'indicator' | 'marker' | 'thumb' | 'value',
    string
  >,
) {
  for (const [part, className] of Object.entries(classNames)) {
    const elements = all(part === 'root' ? 'angle-slider' : `angle-slider-${part}`)
    expect(elements.length).toBeGreaterThan(0)
    for (const element of elements) expect(sorted(element.className)).toEqual(sorted(className))
  }
  const root = all('angle-slider')[0]
  const label = all('angle-slider-label')[0]
  const thumb = all('angle-slider-thumb')[0]
  expect(root.getAttribute('role')).toBe('group')
  expect(label.id).not.toBe('')
  expect(root.getAttribute('aria-labelledby')).toBe(label.id)
  expect(root.style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
  const input = thumb.querySelector('input')!
  expect(input.type).toBe('range')
  expect(input.value).toBe('90')
  expect(input.max).toBe('359')
  expect(input.getAttribute('aria-labelledby')).toBe(label.id)
  expect(input.getAttribute('aria-valuetext')).toBe(format('long'))
  expect(all('angle-slider-value')[0].tagName).toBe('OUTPUT')
  expect(all('angle-slider-value')[0].textContent).toBe(format('narrow'))
  expect([thumb.style.left, thumb.style.top]).toEqual(['100%', '50%'])
  const markers = all('angle-slider-marker')
  expect(markers.map((marker) => marker.getAttribute('aria-hidden'))).toEqual(
    dialMarkers.map(() => 'true'),
  )
  expect(markers.map((marker) => marker.hasAttribute('data-filled'))).toEqual([
    true,
    true,
    false,
    false,
  ])
  expect(markers.map((marker) => marker.hasAttribute('data-active'))).toEqual([
    false,
    true,
    false,
    false,
  ])
}
