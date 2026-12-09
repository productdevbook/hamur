import { expect, vi } from 'vitest'
import { flush } from './render.ts'

/**
 * The gap between a positioner and its anchor, in px. Every rect is empty in jsdom, so the
 * positioner's translation along its side is the offset its `sideOffset` gave it (the navigation
 * menu's positioner writes it as `top` and `left`).
 */
export function sideOffsetOf(positioner: HTMLElement) {
  const side = positioner.getAttribute('data-side')
  if (!positioner.style.transform) {
    const value = side === 'left' || side === 'right' ? positioner.style.left : positioner.style.top
    return Math.abs(parseFloat(value))
  }
  const match = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(positioner.style.transform)
  expect(match).not.toBe(null)
  const [x, y] = [Number(match![1]), Number(match![2])]
  return Math.abs(side === 'left' || side === 'right' ? x : y)
}

/**
 * Waits until the positioner has been placed (its `data-align` and its transform). The navigation
 * menu's positioner has no transform; wait for its offset itself.
 */
export async function placed(positioner: () => HTMLElement | null) {
  return vi.waitFor(async () => {
    await flush()
    const element = positioner()
    expect(element?.getAttribute('data-align')).toBeTruthy()
    expect(element!.style.transform).not.toBe('')
    return element!
  })
}
