import { expect } from 'vitest'

/** The region's markup while active: no role, `tabindex="-1"`, `data-active`, a guard at each end. */
export function expectActive(region: HTMLElement) {
  expect(region.getAttribute('role')).toBeNull()
  expect(region.getAttribute('tabindex')).toBe('-1')
  expect(region.hasAttribute('data-active')).toBe(true)
  expect(region.firstElementChild!.hasAttribute('data-base-ui-focus-guard')).toBe(true)
  expect(region.lastElementChild!.hasAttribute('data-base-ui-focus-guard')).toBe(true)
}

/** The region's markup while inactive: no `data-active` and no guard. */
export function expectInactive(region: HTMLElement) {
  expect(region.hasAttribute('data-active')).toBe(false)
  expect(region.querySelector('[data-base-ui-focus-guard]')).toBeNull()
}

export function pressEscape(target: Element) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  )
}
