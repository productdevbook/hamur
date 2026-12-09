// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ScrollArea, ScrollBar } from '../../angular/scroll-area/scroll-area.ts'
import * as styles from '../../styles/scroll-area.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [ScrollArea, ScrollBar]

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

/** Lets the viewport measure (a microtask after its effects) and the scrollbars mount. */
async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await flush()
}

describe('ScrollArea', () => {
  it('renders the root and the viewport around its content with their classes', async () => {
    await renderTemplate(parts, `<div uiScrollArea [class]="'mt-7'"><p>Content</p></div>`)
    const root = slot('scroll-area')!
    expect(classes(root)).toEqual(classesOf(cn(styles.scrollAreaClassName, 'mt-7')))
    const viewport = slot('scroll-area-viewport')!
    expect(viewport.parentElement).toBe(root)
    // Base UI adds its own class that hides the native scrollbar.
    expect(classes(viewport)).toEqual(
      classesOf(`${styles.scrollAreaViewportClassName} base-ui-disable-scrollbar`),
    )
    expect(viewport.textContent!.trim()).toBe('Content')
  })

  it('shows its vertical scrollbar and thumb once the viewport overflows', async () => {
    await renderTemplate(parts, `<div uiScrollArea><p>Content</p></div>`)
    await settle()
    const [scrollbar] = scrollbars()
    expect(scrollbars()).toHaveLength(1)
    expect(classes(scrollbar)).toEqual(classesOf(styles.scrollAreaScrollbarClassName))
    expect(scrollbar.getAttribute('data-orientation')).toBe('vertical')
    expect(classes(slot('scroll-area-thumb')!)).toEqual(classesOf(styles.scrollAreaThumbClassName))
  })

  it('gives a ScrollBar orientation to Base UI, which writes the data-orientation its classes key on', async () => {
    await renderTemplate(
      parts,
      `<div uiScrollArea>
        <p>Content</p>
        <div uiScrollBar orientation="horizontal" [class]="'mt-7'"></div>
      </div>`,
    )
    await settle()
    expect(
      scrollbars()
        .map((bar) => bar.getAttribute('data-orientation'))
        .toSorted(),
    ).toEqual(['horizontal', 'vertical'])
    const horizontal = scrollbars().find(
      (bar) => bar.getAttribute('data-orientation') === 'horizontal',
    )!
    expect(classes(horizontal)).toEqual(classesOf(cn(styles.scrollAreaScrollbarClassName, 'mt-7')))
    // Base UI lays the bar along the bottom and sizes its thumb by width.
    expect(horizontal.style.bottom).toBe('0px')
    expect(horizontal.firstElementChild!.getAttribute('style')).toContain(
      'width: var(--scroll-area-thumb-width);',
    )
  })
})
