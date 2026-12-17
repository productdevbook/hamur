import { expect, vi } from 'vitest'
import * as styles from '../styles/image-compare.ts'
import { cn } from '../styles/utils.ts'

export const label = 'Photo before and after editing'

export const rootClass = 'mt-7'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

/**
 * The comparison at its start: each part's classes (as sets, since Angular writes them one by one),
 * both layers named by their `data-orientation`, the Divider hidden from assistive technology and
 * the Handle holding the visually hidden range input named by the app, at 50.
 */
export function expectImageCompare() {
  const root = slot('image-compare')
  expect(classesOf(root)).toEqual(sorted(cn(styles.imageCompareClassName, rootClass)))
  expect(root.getAttribute('data-orientation')).toBe('horizontal')
  expect(root.style.getPropertyValue('--image-compare-position')).toBe('50%')

  for (const name of ['image-compare-before', 'image-compare-after']) {
    const layer = slot(name)
    expect(classesOf(layer), name).toEqual(sorted(styles.imageCompareLayerClassName))
    expect(layer.getAttribute('data-orientation'), name).toBe('horizontal')
    expect(layer.querySelector('img'), name).not.toBeNull()
  }

  const divider = slot('image-compare-divider')
  expect(classesOf(divider)).toEqual(sorted(styles.imageCompareDividerClassName))
  expect(divider.getAttribute('aria-hidden')).toBe('true')

  const handle = slot('image-compare-handle')
  expect(classesOf(handle)).toEqual(sorted(styles.imageCompareHandleClassName))
  const input = handle.querySelector<HTMLInputElement>('input[type="range"]')!
  expect(input.getAttribute('aria-label')).toBe(label)
  expect(input.value).toBe('50')
}

/** The Right Arrow key on the range input moves the position by one step. */
export async function expectKeyMoves(press: (action: () => void) => unknown = (a) => a()) {
  const input = slot('image-compare-handle').querySelector<HTMLInputElement>('input')!
  await press(() =>
    input.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' }),
    ),
  )
  await vi.waitFor(() =>
    expect(slot('image-compare').style.getPropertyValue('--image-compare-position')).toBe('51%'),
  )
}
