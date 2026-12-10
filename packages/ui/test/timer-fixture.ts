import { expect, vi } from 'vitest'

export const duration = 300000

export const button = { variant: 'outline', size: 'icon' } as const

export const icons = {
  play: ['M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z'],
  pause: ['rect 14', 'rect 5'],
  restart: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
}

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

function trigger(action: string) {
  return document.querySelector<HTMLElement>(
    `[data-slot="timer-trigger"][data-action="${action}"]`,
  )!
}

/**
 * The composed idle countdown of five minutes: each part's classes (as sets, since Angular writes
 * them one by one), the Value a `timer` named by the Label with a hidden long form and the drawn
 * time, the toggle named "Start" and the reset `aria-disabled`, each with lucide's Play, Pause and
 * RotateCcw hidden from assistive technology, and the empty status region as the Root's last child.
 */
export function expectTimer(
  classNames: Record<'root' | 'label' | 'value' | 'trigger', string>,
  iconClassNames: Record<keyof typeof icons, string>,
) {
  const root = slot('timer')
  const label = slot('timer-label')
  const value = slot('timer-value')
  const elements = { root, label, value, trigger: trigger('toggle') }
  for (const [part, element] of Object.entries(elements)) {
    expect(sorted(element.getAttribute('class') ?? '')).toEqual(
      sorted(classNames[part as keyof typeof elements]),
    )
  }
  expect(sorted(trigger('reset').getAttribute('class') ?? '')).toEqual(sorted(classNames.trigger))
  expect(root.hasAttribute('data-idle')).toBe(true)
  expect(value.tagName).toBe('TIME')
  expect(value.getAttribute('role')).toBe('timer')
  expect(value.getAttribute('aria-live')).toBe('off')
  expect(label.id).not.toBe('')
  expect(value.getAttribute('aria-labelledby')).toBe(label.id)
  const [spoken, drawn] = [...value.children] as HTMLElement[]
  expect(spoken.textContent).toMatch(/5/)
  expect(drawn.getAttribute('aria-hidden')).toBe('true')
  expect(drawn.textContent).toMatch(/^5\D00$/)
  for (const [action, name] of [
    ['toggle', 'Start'],
    ['reset', 'Reset'],
  ]) {
    const element = trigger(action)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.getAttribute('aria-label')).toBe(name)
    const svgs = [...element.querySelectorAll('svg')]
    expect(svgs.map((svg) => svg.getAttribute('aria-hidden'))).toEqual(['true', 'true', 'true'])
    expect(
      svgs.map((svg) =>
        [...svg.children].map((c) => c.getAttribute('d') ?? `rect ${c.getAttribute('x')}`),
      ),
    ).toEqual([icons.play, icons.pause, icons.restart])
    expect(svgs.map((svg) => sorted(svg.getAttribute('class') ?? ''))).toEqual(
      [iconClassNames.play, iconClassNames.pause, iconClassNames.restart].map(sorted),
    )
  }
  expect(trigger('toggle').hasAttribute('aria-disabled')).toBe(false)
  expect(trigger('reset').getAttribute('aria-disabled')).toBe('true')
  const region = root.lastElementChild as HTMLElement
  expect(region.getAttribute('role')).toBe('status')
  expect(region.textContent).toBe('')
}

/** A press on the toggle starts the run: `data-running`, the toggle named "Pause", reset enabled. */
export async function expectPressStarts(press: (action: () => void) => unknown = (a) => a()) {
  const root = slot('timer')
  await press(() => trigger('toggle').click())
  await vi.waitFor(() => expect(root.hasAttribute('data-running')).toBe(true))
  expect(trigger('toggle').hasAttribute('data-running')).toBe(true)
  expect(trigger('toggle').getAttribute('aria-label')).toBe('Pause')
  expect(trigger('reset').hasAttribute('aria-disabled')).toBe(false)
}
