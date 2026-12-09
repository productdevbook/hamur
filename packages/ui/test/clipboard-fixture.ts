import { expect, vi } from 'vitest'

// What the five frameworks' Clipboard tests share: the value, the Trigger's button and lucide's paths.

export const link = 'https://example.com/r/42'

export const button = { variant: 'outline', size: 'icon' } as const

export const icons = {
  copy: ['M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'],
  copied: ['M20 6 9 17l-5-5'],
  failed: ['M18 6 6 18', 'm6 6 12 12'],
}

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

/** A clipboard whose `writeText` resolves, set after the render (user-event installs its own). */
export function stubClipboard() {
  const writeText = vi.fn(() => Promise.resolve())
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  return writeText
}

/**
 * The composed clipboard's markup: each part's classes (as sets, since Angular writes them one by
 * one), the Label for the read-only Input, the Trigger named "Copy" and the Label, the hidden
 * Indicator with lucide's Copy, Check and X, and the empty status region as the Root's last child.
 */
export function expectClipboard(
  classNames: Record<'root' | 'label' | 'input' | 'trigger' | 'indicator', string>,
  iconClassNames: Record<keyof typeof icons, string>,
) {
  for (const [part, className] of Object.entries(classNames)) {
    const element = slot(part === 'root' ? 'clipboard' : `clipboard-${part}`)
    expect(sorted(element.getAttribute('class') ?? '')).toEqual(sorted(className))
  }
  const root = slot('clipboard')
  const label = slot('clipboard-label')
  const input = slot('clipboard-input') as HTMLInputElement
  const trigger = slot('clipboard-trigger')
  const indicator = slot('clipboard-indicator')
  expect(label.tagName).toBe('LABEL')
  expect(input.id).not.toBe('')
  expect(label.getAttribute('for')).toBe(input.id)
  expect(input.readOnly).toBe(true)
  expect(input.value).toBe(link)
  expect(trigger.tagName).toBe('BUTTON')
  expect(trigger.getAttribute('type')).toBe('button')
  expect(trigger.getAttribute('aria-label')).toBe('Copy')
  expect(trigger.getAttribute('aria-labelledby')).toBe(`${trigger.id} ${label.id}`)
  expect(indicator.parentElement).toBe(trigger)
  expect(indicator.getAttribute('aria-hidden')).toBe('true')
  const svgs = [...indicator.querySelectorAll('svg')]
  expect(
    svgs.map((svg) => [...svg.querySelectorAll('path')].map((p) => p.getAttribute('d'))),
  ).toEqual([icons.copy, icons.copied, icons.failed])
  expect(svgs.map((svg) => sorted(svg.getAttribute('class') ?? ''))).toEqual(
    [iconClassNames.copy, iconClassNames.copied, iconClassNames.failed].map(sorted),
  )
  const region = root.lastElementChild as HTMLElement
  expect(region.getAttribute('role')).toBe('status')
  expect(region.textContent).toBe('')
  expect(root.hasAttribute('data-copied')).toBe(false)
}

/** A press writes the value; the parts take `data-copied` and the region says "Copied". */
export async function expectPressCopies(
  writeText: ReturnType<typeof stubClipboard>,
  press: (action: () => void) => unknown = (action) => action(),
) {
  const root = slot('clipboard')
  await press(() => slot('clipboard-trigger').click())
  expect(writeText).toHaveBeenCalledWith(link)
  await vi.waitFor(() => expect(root.hasAttribute('data-copied')).toBe(true))
  expect(slot('clipboard-indicator').hasAttribute('data-copied')).toBe(true)
  expect((root.lastElementChild as HTMLElement).textContent).toBe('Copied')
}
