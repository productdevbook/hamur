import { expect, vi } from 'vitest'

export const button = { variant: 'ghost', size: 'icon-xs' } as const

export const icons = {
  minimize: ['M5 12h14'],
  maximize: ['rect 3'],
  restore: ['rect 8', 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'],
  close: ['M18 6 6 18', 'm6 6 12 12'],
  grip: ['M21 13 13 21', 'M21 19 19 21'],
}

export type Part =
  | 'popup'
  | 'dragHandle'
  | 'title'
  | 'body'
  | 'toggle'
  | 'maximize'
  | 'resizeHandle'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="floating-panel-${name}"]`)!
}

function paths(svg: Element) {
  return [...svg.children].map((c) => c.getAttribute('d') ?? `rect ${c.getAttribute('x')}`)
}

/**
 * The open panel: each part's classes (as sets, since Angular writes them one by one), a
 * non-modal `dialog` named by its `h2` Title, the toggles named by `labels` and not pressed, each
 * with lucide's icons hidden from assistive technology, Close named by its hidden text, and the
 * corner handle hidden from assistive technology with its grip.
 */
export async function expectOpenPanel(
  classNames: Record<Part, string>,
  iconClassNames: Record<'maximize' | 'restore' | 'grip', string>,
) {
  await vi.waitFor(() => expect(slot('popup')).not.toBeNull())
  const popup = slot('popup')
  const title = slot('title')
  const elements = {
    popup,
    dragHandle: slot('drag-handle'),
    title,
    body: slot('body'),
    toggle: slot('minimize'),
    maximize: slot('maximize'),
    resizeHandle: slot('resize-handle'),
  }
  for (const [part, element] of Object.entries(elements)) {
    expect(sorted(element.getAttribute('class') ?? '')).toEqual(sorted(classNames[part as Part]))
  }
  expect(sorted(slot('close').getAttribute('class') ?? '')).toEqual(sorted(classNames.toggle))
  expect(popup.getAttribute('role')).toBe('dialog')
  expect(popup.hasAttribute('aria-modal')).toBe(false)
  expect(popup.getAttribute('tabindex')).toBe('0')
  expect(title.tagName).toBe('H2')
  expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
  expect(popup.style.position).toBe('fixed')
  for (const [name, label] of [
    ['minimize', 'Minimize'],
    ['maximize', 'Maximize'],
  ]) {
    const toggle = slot(name)
    expect(toggle.tagName).toBe('BUTTON')
    expect(toggle.getAttribute('type')).toBe('button')
    expect(toggle.getAttribute('aria-label')).toBe(label)
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
  }
  const minimizeSvgs = [...slot('minimize').querySelectorAll('svg')]
  expect(minimizeSvgs.map((svg) => svg.getAttribute('aria-hidden'))).toEqual(['true'])
  expect(minimizeSvgs.map(paths)).toEqual([icons.minimize])
  const maximizeSvgs = [...slot('maximize').querySelectorAll('svg')]
  expect(maximizeSvgs.map((svg) => svg.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
  expect(maximizeSvgs.map(paths)).toEqual([icons.maximize, icons.restore])
  expect(maximizeSvgs.map((svg) => sorted(svg.getAttribute('class') ?? ''))).toEqual(
    [iconClassNames.maximize, iconClassNames.restore].map(sorted),
  )
  const close = slot('close')
  expect(close.tagName).toBe('BUTTON')
  expect(close.textContent?.trim()).toBe('Close')
  expect(close.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  expect(paths(close.querySelector('svg')!)).toEqual(icons.close)
  const handle = slot('resize-handle')
  expect(handle.getAttribute('aria-hidden')).toBe('true')
  expect(handle.getAttribute('data-position')).toBe('bottom-right')
  expect(handle.hasAttribute('data-disabled')).toBe(false)
  const grip = handle.querySelector('svg')!
  expect(paths(grip)).toEqual(icons.grip)
  expect(sorted(grip.getAttribute('class') ?? '')).toEqual(sorted(iconClassNames.grip))
  expect(slot('body').hidden).toBe(false)
}

/**
 * A press on Maximize maximizes the panel and disables the handle; a press on Minimize then hides
 * the Body.
 */
export async function expectStagePresses(press: (action: () => void) => unknown = (a) => a()) {
  await vi.waitFor(() => expect(slot('popup')).not.toBeNull())
  const popup = slot('popup')
  await press(() => slot('maximize').click())
  await vi.waitFor(() => expect(popup.hasAttribute('data-maximized')).toBe(true))
  expect(slot('maximize').getAttribute('aria-pressed')).toBe('true')
  expect(slot('maximize').hasAttribute('data-pressed')).toBe(true)
  expect(slot('resize-handle').hasAttribute('data-disabled')).toBe(true)
  await press(() => slot('minimize').click())
  await vi.waitFor(() => expect(popup.hasAttribute('data-minimized')).toBe(true))
  expect(slot('minimize').getAttribute('aria-pressed')).toBe('true')
  expect(slot('body').hidden).toBe(true)
}
