import { expect, vi } from 'vitest'

export const linkLabel = 'Skip to main content'

export const targetId = 'main-content'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function link() {
  return document.querySelector<HTMLAnchorElement>('[data-slot="skip-nav-link"]')!
}

/**
 * The link as the first stop of the page: an `a` to the target's fragment with its classes (as
 * sets, since Angular writes them one by one), hidden while it has no focus.
 */
export function expectSkipNavLink(className: string) {
  const element = link()
  expect(element.tagName).toBe('A')
  expect(element.getAttribute('href')).toBe(`#${targetId}`)
  expect(element.textContent?.trim()).toBe(linkLabel)
  expect(sorted(element.getAttribute('class') ?? '')).toEqual(sorted(className))
  expect(element.hasAttribute('data-revealed')).toBe(false)
}

/** Focus reveals the link, and Enter on it moves the focus to the target. */
export async function expectRevealsAndSkips() {
  const element = link()
  expect(element.hasAttribute('data-revealed')).toBe(false)
  element.focus()
  await vi.waitFor(() => expect(element.hasAttribute('data-revealed')).toBe(true))
  element.click()
  await vi.waitFor(() => expect(document.activeElement).toBe(document.getElementById(targetId)))
}
