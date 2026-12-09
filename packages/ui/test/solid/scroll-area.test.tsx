import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ScrollArea, ScrollBar } from '../../solid/scroll-area.tsx'
import * as styles from '../../styles/scroll-area.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function scrollbars() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="scroll-area-scrollbar"]')]
}

// jsdom has no layout: the viewport is given a content larger than its box on both axes, so Base
// UI shows the scrollbars it would show in a browser.
const sizes = { clientHeight: 100, clientWidth: 100, scrollHeight: 400, scrollWidth: 400 }
const saved = Object.keys(sizes).map(
  (key) => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const,
)

beforeEach(() => {
  for (const [key, value] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value })
  }
  return () => {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor)
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key]
    }
  }
})

describe('ScrollArea', () => {
  it('renders the root and the viewport around its children with their classes', async () => {
    await render(() => (
      <ScrollArea class="mt-7">
        <p>Content</p>
      </ScrollArea>
    ))
    const root = slot('scroll-area')!
    expect(root.getAttribute('class')).toBe(cn(styles.scrollAreaClassName, 'mt-7'))
    const viewport = slot('scroll-area-viewport')!
    expect(viewport.parentElement).toBe(root)
    // Base UI adds its own class that hides the native scrollbar.
    expect([...viewport.classList].toSorted()).toEqual(
      `${styles.scrollAreaViewportClassName} base-ui-disable-scrollbar`.split(' ').toSorted(),
    )
    expect(viewport.textContent).toBe('Content')
  })

  it('shows its vertical scrollbar and thumb once the viewport overflows', async () => {
    await render(() => (
      <ScrollArea>
        <p>Content</p>
      </ScrollArea>
    ))
    await interact(() => {})
    const [scrollbar] = scrollbars()
    expect(scrollbars()).toHaveLength(1)
    expect(scrollbar.getAttribute('class')).toBe(styles.scrollAreaScrollbarClassName)
    expect(scrollbar.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('scroll-area-thumb')!.getAttribute('class')).toBe(styles.scrollAreaThumbClassName)
  })

  it('gives a ScrollBar orientation to Base UI, which writes the data-orientation its classes key on', async () => {
    await render(() => (
      <ScrollArea>
        <p>Content</p>
        <ScrollBar orientation="horizontal" class="mt-7" />
      </ScrollArea>
    ))
    await interact(() => {})
    expect(
      scrollbars()
        .map((bar) => bar.getAttribute('data-orientation'))
        .toSorted(),
    ).toEqual(['horizontal', 'vertical'])
    const horizontal = scrollbars().find(
      (bar) => bar.getAttribute('data-orientation') === 'horizontal',
    )!
    expect(horizontal.getAttribute('class')).toBe(cn(styles.scrollAreaScrollbarClassName, 'mt-7'))
    // Base UI lays the bar along the bottom and sizes its thumb by width.
    expect(horizontal.style.bottom).toBe('0px')
    expect(horizontal.firstElementChild!.getAttribute('style')).toContain(
      'width: var(--scroll-area-thumb-width);',
    )
  })
})
