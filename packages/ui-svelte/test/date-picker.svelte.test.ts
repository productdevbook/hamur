import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DatePickerFixture from './fixtures/DatePickerFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
  await tick()
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(DatePickerFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  return {
    container,
    segment: (kind: string, scope = 'control') =>
      byTestId(scope)!.querySelector<HTMLInputElement>(`input[data-type="${kind}"]`)!,
    cell: (date: string) =>
      document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]`),
  }
}

/** Types digits into a segment as the browser does: a cancelable `beforeinput` per character. */
async function type(input: HTMLInputElement, text: string) {
  for (const data of text) {
    const target = (document.activeElement as HTMLInputElement | null) ?? input
    const event = new InputEvent('beforeinput', {
      data,
      inputType: 'insertText',
      bubbles: true,
      cancelable: true,
    })
    if (target.dispatchEvent(event)) {
      target.value += data
      target.dispatchEvent(
        new InputEvent('input', { data, inputType: 'insertText', bubbles: true }),
      )
    }
    flushSync()
    await flush()
  }
}

function keyDown(target: Element, init: KeyboardEventInit) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('Svelte DatePicker', () => {
  it('binds the control ref and anchors the popup to it', async () => {
    await render()
    expect(byTestId('ref')!.textContent).toBe('control')
    expect(byTestId('control')!.getAttribute('role')).toBe('group')
    expect(byTestId('control')!.hasAttribute('data-popup-open')).toBe(false)
    byTestId('trigger')!.click()
    await flush()
    expect(byTestId('popup')).not.toBe(null)
    expect(byTestId('control')!.hasAttribute('data-popup-open')).toBe(true)
  })

  it('runs the onkeydown of the Control first and skips Alt+Down when it prevents default', async () => {
    const onControlKeyDown = vi.fn((event: KeyboardEvent) => event.preventDefault())
    const { segment } = await render({ onControlKeyDown })
    segment('month').focus()
    keyDown(segment('month'), { key: 'ArrowDown', altKey: true })
    await flush()
    expect(onControlKeyDown).toHaveBeenCalledTimes(1)
    expect(byTestId('popup')).toBe(null)

    cleanups.splice(0).forEach((cleanup) => cleanup())
    const passing = vi.fn()
    const opened = await render({ onControlKeyDown: passing })
    opened.segment('month').focus()
    keyDown(opened.segment('month'), { key: 'ArrowDown', altKey: true })
    await flush()
    expect(passing).toHaveBeenCalledTimes(1)
    expect(byTestId('popup')).not.toBe(null)
  })

  it('runs the onkeydown of the Popup and closes it with Alt+ArrowUp', async () => {
    const onPopupKeyDown = vi.fn()
    const onOpenChange = vi.fn()
    const { cell } = await render({ onPopupKeyDown, onOpenChange, defaultOpen: true })
    expect(byTestId('popup')).not.toBe(null)
    keyDown(cell('2026-11-07')!, { key: 'ArrowUp', altKey: true })
    await flush()
    expect(onPopupKeyDown).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'keyboard' }),
    )
  })

  it('shows a controlled value again when the parent keeps its value', async () => {
    const onValueChange = vi.fn()
    const { cell, segment } = await render({
      controlled: true,
      keep: true,
      value: '2026-11-07',
      onValueChange,
      defaultOpen: true,
    })
    cell('2026-11-12')!.click()
    await flush()
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('2026-11-12')
    expect(byTestId('value')!.textContent).toBe('2026-11-07')
    expect(segment('day').value).toBe('7')
  })
})

describe('Svelte DateRangePicker', () => {
  it('renders an Input children snippet of segments inside the input group', async () => {
    await render({ range: true, snippet: true })
    const start = byTestId('start')!
    expect(start.getAttribute('role')).toBe('group')
    expect(start.getAttribute('aria-label')).toBe('Start date')
    expect(start.querySelector('[data-testid="start-month"]')!.tagName).toBe('INPUT')
    expect(byTestId('separator')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('keeps the popup open on the first Escape with a pending start, and closes on the second', async () => {
    const onOpenChange = vi.fn()
    const { cell } = await render({ range: true, defaultOpen: true, onOpenChange })
    cell('2026-11-10')!.click()
    await flush()
    keyDown(cell('2026-11-10')!, { key: 'Escape' })
    await flush()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(byTestId('popup')).not.toBe(null)
    keyDown(cell('2026-11-10')!, { key: 'Escape' })
    await flush()
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('commits a typed range once, and a controlled parent that keeps its value resets the inputs', async () => {
    const onValueChange = vi.fn()
    const { segment } = await render({ range: true, onValueChange })
    segment('month', 'start').focus()
    await type(segment('month', 'start'), '11072026')
    expect(onValueChange).not.toHaveBeenCalled()
    segment('month', 'end').focus()
    await type(segment('month', 'end'), '11092026')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-07', end: '2026-11-09' })

    cleanups.splice(0).forEach((cleanup) => cleanup())
    const kept = await render({
      range: true,
      controlled: true,
      keep: true,
      value: { start: '2026-11-07', end: '2026-11-09' },
    })
    kept.segment('day', 'end').focus()
    await type(kept.segment('day', 'end'), '12')
    expect(byTestId('value')!.textContent).toBe('2026-11-07/2026-11-09')
    expect(kept.segment('day', 'end').value).toBe('9')
  })
})
