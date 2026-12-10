import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RadioAuditFixture from './fixtures/RadioAuditFixture.svelte'

class Holder<T> {
  current: T | null = null
}

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(RadioAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  const input = (value: string) =>
    container.querySelector<HTMLInputElement>(`input[type=radio][value=${value}]`)!
  return {
    container,
    current,
    get,
    input,
    async click(id: string) {
      get(id)!.click()
      await settle()
    },
    async key(id: string, key: string) {
      get(id)!.focus()
      get(id)!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      get(id)!.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('Radio: selecting', () => {
  it('selects on press and reports the value, the none reason and the event', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe('b')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(view.get('b')!.getAttribute('aria-checked')).toBe('true')
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('false')
    expect(view.input('b').checked).toBe(true)
    expect(view.input('a').checked).toBe(false)
  })

  it('keeps the value, and every input, when the change is canceled', async () => {
    const view = await render({
      group: { defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('b')
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('true')
    expect(view.get('b')!.getAttribute('aria-checked')).toBe('false')
    expect(view.input('a').checked).toBe(true)
    expect(view.input('b').checked).toBe(false)
  })

  it('follows a controlled group value', async () => {
    const view = await render({ group: { value: 'a', onValueChange: () => {} } })
    await view.click('b')
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('true')
    expect(view.input('a').checked).toBe(true)
    expect(view.input('b').checked).toBe(false)
    await view.update({ group: { value: 'b', onValueChange: () => {} } })
    expect(view.get('b')!.getAttribute('aria-checked')).toBe('true')
  })

  it('is checked alone only with the empty value', async () => {
    const view = await render({ variant: 'alone' })
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('true')
    expect(view.get('b')!.getAttribute('aria-checked')).toBe('false')
  })

  it('moves and selects with the arrow keys, with one tab stop', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    expect(view.get('a')!.getAttribute('tabindex')).toBe('0')
    expect(view.get('b')!.getAttribute('tabindex')).toBe('-1')
    await view.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('b'))
    expect(view.get('b')!.getAttribute('aria-checked')).toBe('true')
  })
})

describe('Radio: states', () => {
  it('disables with the radio and with the group', async () => {
    const onValueChange = vi.fn()
    const view = await render({ a: { disabled: true }, group: { onValueChange } })
    expect(view.get('a')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a')!.getAttribute('aria-disabled')).toBe('true')
    expect(view.input('a').disabled).toBe(true)
    await view.click('a')
    expect(onValueChange).not.toHaveBeenCalled()
    const grouped = await render({ group: { disabled: true, onValueChange } })
    expect(grouped.get('b')!.hasAttribute('data-disabled')).toBe(true)
    await grouped.click('b')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('takes readOnly and required from the radio and the group', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { readOnly: true, required: true, onValueChange } })
    expect(view.get('a')!.hasAttribute('data-readonly')).toBe(true)
    expect(view.get('a')!.hasAttribute('data-required')).toBe(true)
    expect(view.input('a').required).toBe(true)
    await view.click('b')
    expect(onValueChange).not.toHaveBeenCalled()
    const own = await render({ a: { readOnly: true, required: true } })
    expect(own.get('a')!.hasAttribute('data-readonly')).toBe(true)
    expect(own.get('a')!.hasAttribute('data-required')).toBe(true)
  })

  it('renders a button with nativeButton and a render snippet', async () => {
    const view = await render({ variant: 'render' })
    const root = view.get('a')!
    expect(root.tagName).toBe('BUTTON')
    expect(root.getAttribute('type')).toBe('button')
    expect(root.getAttribute('data-seen')).toBe('false')
    await view.click('a')
    expect(root.getAttribute('data-seen')).toBe('true')
  })

  it('shows the Indicator while checked, or always with keepMounted', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    expect(view.get('a-indicator')).not.toBeNull()
    expect(view.get('b-indicator')).toBeNull()
    expect(view.get('a-indicator')!.hasAttribute('data-checked')).toBe(true)
    const kept = await render({ group: { defaultValue: 'a' }, indicator: { keepMounted: true } })
    expect(kept.container.querySelectorAll('[data-testid=b-indicator]').length).toBe(1)
    expect(kept.get('b-indicator')!.hasAttribute('data-unchecked')).toBe(true)
  })

  it('writes class and style as functions of the state', async () => {
    const view = await render({
      group: { defaultValue: 'a' },
      a: {
        class: (state: any) => (state.checked ? 'on' : 'off'),
        style: (state: any) => ({ opacity: state.checked ? '1' : '0.5' }),
      },
    })
    expect(view.get('a')!.className).toBe('on')
    expect(view.get('a')!.style.opacity).toBe('1')
  })

  it('takes an id for the hidden input and sets the group name on it', async () => {
    const view = await render({ a: { id: 'my-a' } })
    expect(view.input('a').id).toBe('my-a')
    expect(view.input('a').name).toBe('letter')
  })

  it('reports the hidden input through inputRef', async () => {
    const inputRef = new Holder<HTMLInputElement>()
    const view = await render({ a: { inputRef } })
    expect(inputRef.current).toBe(view.input('a'))
  })
})

describe('Radio in a Field and a Form', () => {
  it('is named by the Field label, with its description and touched state', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('group')!.getAttribute('aria-labelledby')).toBe(view.get('label')!.id)
    await view.click('a')
    expect(view.get('group')!.closest('form')!.querySelector('[data-touched]')).not.toBeNull()
  })

  it('shows an invalid Field on every radio', async () => {
    const view = await render({ variant: 'field', field: { invalid: true } })
    expect(view.get('a')!.getAttribute('aria-invalid')).toBe('true')
    expect(view.get('error')).not.toBeNull()
  })

  it('submits the checked value under the Field name', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit })
    await view.click('a')
    view.get('submit')!.click()
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ letter: 'a' })
  })
})
