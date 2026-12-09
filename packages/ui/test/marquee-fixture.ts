import { expect, vi } from 'vitest'

export const label = 'Latest news'

export const items = ['Alpha', 'Beta', 'Gamma']

export const button = { variant: 'outline', size: 'icon-sm' } as const

export const icons = {
  pause: ['rect 14', 'rect 5'],
  play: ['M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z'],
}

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

/**
 * The composed playing marquee: each part's classes (as sets, since Angular writes them one by
 * one), the Root a `marquee` named by the app and not live, the outline `icon-sm` PlayControl named
 * "Pause scrolling" with lucide's Pause and Play hidden from assistive technology, the Viewport a
 * flex row, and the original Content with its items and no copy before measurement.
 */
export function expectMarquee(
  classNames: Record<'root' | 'control' | 'viewport' | 'content', string>,
  iconClassNames: Record<keyof typeof icons, string>,
) {
  const root = slot('marquee')
  const control = slot('marquee-play-control')
  const viewport = slot('marquee-viewport')
  const content = slot('marquee-content')
  const elements = { root, control, viewport, content }
  for (const [part, element] of Object.entries(elements)) {
    expect(sorted(element.getAttribute('class') ?? '')).toEqual(
      sorted(classNames[part as keyof typeof elements]),
    )
  }
  expect(root.getAttribute('role')).toBe('marquee')
  expect(root.getAttribute('aria-live')).toBe('off')
  expect(root.getAttribute('aria-label')).toBe(label)
  expect(root.hasAttribute('data-playing')).toBe(true)
  expect(control.tagName).toBe('BUTTON')
  expect(control.getAttribute('type')).toBe('button')
  expect(control.getAttribute('aria-label')).toBe('Pause scrolling')
  expect(control.hasAttribute('data-playing')).toBe(true)
  const svgs = [...control.querySelectorAll('svg')]
  expect(svgs.map((svg) => svg.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
  expect(
    svgs.map((svg) =>
      [...svg.children].map((c) => c.getAttribute('d') ?? `rect ${c.getAttribute('x')}`),
    ),
  ).toEqual([icons.pause, icons.play])
  expect(svgs.map((svg) => sorted(svg.getAttribute('class') ?? ''))).toEqual(
    [iconClassNames.pause, iconClassNames.play].map(sorted),
  )
  expect(viewport.parentElement).toBe(root)
  expect(viewport.style.display).toBe('flex')
  expect(content.parentElement).toBe(viewport)
  expect(content.getAttribute('data-index')).toBe('0')
  expect(content.hasAttribute('aria-hidden')).toBe(false)
  expect([...content.children].map((item) => item.textContent)).toEqual(items)
  expect(document.querySelectorAll('[data-slot="marquee-content"]')).toHaveLength(1)
}

/** A press on the PlayControl stops the motion: no `data-playing`, the name "Start scrolling". */
export async function expectPressStops(press: (action: () => void) => unknown = (a) => a()) {
  const root = slot('marquee')
  const control = slot('marquee-play-control')
  await press(() => control.click())
  await vi.waitFor(() => expect(root.hasAttribute('data-playing')).toBe(false))
  expect(control.hasAttribute('data-playing')).toBe(false)
  expect(control.getAttribute('aria-label')).toBe('Start scrolling')
}
