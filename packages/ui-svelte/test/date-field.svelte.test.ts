import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DateFieldFixture from './fixtures/DateFieldFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(DateFieldFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const query = (selector: string) => container.querySelector<HTMLElement>(selector)!
  return {
    container,
    root: query('[data-testid="root"]'),
    segment: (kind: string) => query(`input[data-type="${kind}"]`) as HTMLInputElement,
    segments: () =>
      Array.from(container.querySelectorAll<HTMLInputElement>('input[role="spinbutton"]')),
    hidden: () => query('input[aria-hidden="true"]') as HTMLInputElement,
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

describe('Svelte DateField', () => {
  it('renders one input per editable segment in the locale order, literals as spans', async () => {
    const { segments, container, hidden } = await render({ 'aria-label': 'Birthday' })
    expect(segments().map((input) => input.dataset.type)).toEqual(['month', 'day', 'year'])
    const literals = container.querySelectorAll('span[data-type="literal"]')
    expect(literals).toHaveLength(2)
    expect(literals[0].getAttribute('aria-hidden')).toBe('true')
    expect(segments().every((input) => !input.hasAttribute('name'))).toBe(true)
    expect(hidden().type).toBe('date')
  })

  it('types a date and reports it (uncontrolled)', async () => {
    const onValueChange = vi.fn()
    const { segment, hidden, root } = await render({
      'aria-label': 'Birthday',
      onValueChange,
      name: 'd',
    })
    segment('month').focus()
    await type(segment('month'), '11072026')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    expect(hidden().value).toBe('2026-11-07')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(segment('year').value).toBe('2026')
  })

  it('follows a controlled value and shows it again when the parent keeps its value', async () => {
    const { segment, container } = await render({
      'aria-label': 'Birthday',
      controlled: true,
      value: '2026-11-07',
    })
    expect(segment('day').value).toBe('7')
    segment('day').focus()
    await type(segment('day'), '09')
    expect(container.querySelector('[data-testid="value"]')!.textContent).toBe('2026-11-09')
    expect(segment('day').value).toBe('9')

    cleanups.splice(0).forEach((cleanup) => cleanup())
    const onValueChange = vi.fn()
    const kept = await render({
      'aria-label': 'Birthday',
      controlled: true,
      keep: true,
      value: '2026-11-07',
      onValueChange,
    })
    kept.segment('day').focus()
    await type(kept.segment('day'), '09')
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('2026-11-09')
    expect(kept.segment('day').value).toBe('7')
  })

  it('is named by a Field label and the value text', async () => {
    const { root, container, segment } = await render({
      label: 'Birthday',
      defaultValue: '2026-11-07',
    })
    const label = container.querySelector('[data-testid="label"]')!
    const [labelId, valueTextId] = root.getAttribute('aria-labelledby')!.split(' ')
    expect(labelId).toBe(label.id)
    expect(document.getElementById(valueTextId)!.textContent).not.toBe('')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(segment('month').getAttribute('aria-labelledby')).toContain(label.id)
  })

  it('renders the segments from a children snippet', async () => {
    const { container } = await render({ 'aria-label': 'Birthday', snippet: true })
    expect(container.querySelector('[data-testid="segment-month"]')!.tagName).toBe('INPUT')
    expect(container.querySelector('[data-testid="segment-literal"]')!.tagName).toBe('SPAN')
  })

  it('clears the value with Clear', async () => {
    const onValueChange = vi.fn()
    const { container, segment, root } = await render({
      'aria-label': 'Birthday',
      defaultValue: '2026-11-07',
      onValueChange,
    })
    expect(root.hasAttribute('data-filled')).toBe(true)
    container.querySelector<HTMLButtonElement>('[data-testid="clear"]')!.click()
    await flush()
    expect(onValueChange).toHaveBeenCalledWith(null, expect.objectContaining({ reason: 'clear' }))
    expect(segment('month').value).toBe('')
    expect(root.hasAttribute('data-empty')).toBe(true)
  })
})
