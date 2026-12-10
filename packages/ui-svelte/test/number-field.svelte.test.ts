import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NumberFieldFixture from './fixtures/NumberFieldFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(NumberFieldFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    get,
    input: get<HTMLInputElement>('input'),
    increment: get<HTMLButtonElement>('increment'),
    decrement: get<HTMLButtonElement>('decrement'),
  }
}

function type(input: HTMLInputElement, text: string) {
  input.value = text
  return input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
}

function key(input: HTMLInputElement, name: string) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  return input.dispatchEvent(event)
}

describe('Svelte NumberField', () => {
  it('renders the group, the input and the stepper buttons with their attributes', async () => {
    const { get, input, increment, decrement } = await render({ defaultValue: 5, min: 0, max: 10 })

    expect(get('group').getAttribute('role')).toBe('group')
    expect(input.getAttribute('aria-roledescription')).toBe('Number field')
    expect(input.value).toBe(new Intl.NumberFormat().format(5))
    expect(increment.getAttribute('aria-label')).toBe('Increase')
    expect(decrement.getAttribute('aria-label')).toBe('Decrease')
    expect(increment.getAttribute('aria-controls')).toBe(input.id)
    expect(increment.getAttribute('tabindex')).toBe('-1')
  })

  describe('rapid back-to-back input', () => {
    it.each([{ controlled: false }, { controlled: true }])(
      'steps from the value the previous click set (controlled: $controlled)',
      async ({ controlled }) => {
        const onValueChange = vi.fn()
        const { input, increment } = await render({
          controlled,
          value: controlled ? 0 : undefined,
          defaultValue: controlled ? undefined : 0,
          onValueChange,
        })

        // No flush between the clicks: the second one must see the value the first one stored.
        increment.click()
        increment.click()
        increment.click()

        expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([1, 2, 3])
        await flush()
        expect(input.value).toBe('3')
      },
    )

    it('steps from the value the previous key press set', async () => {
      const onValueChange = vi.fn()
      const { input } = await render({ defaultValue: 5, onValueChange })

      expect(key(input, 'ArrowUp')).toBe(false)
      expect(key(input, 'ArrowUp')).toBe(false)
      expect(key(input, 'ArrowDown')).toBe(false)

      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([6, 7, 6])
      await flush()
      expect(input.value).toBe('6')
    })

    it('keeps typed text and reports each parseable value', async () => {
      const onValueChange = vi.fn()
      const { input } = await render({ onValueChange })

      type(input, '1')
      type(input, '12')
      type(input, '123')

      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([1, 12, 123])
      await flush()
      expect(input.value).toBe('123')
    })

    it('commits the typed value before a step that follows without a render', async () => {
      const onValueChange = vi.fn()
      const { input, increment } = await render({ defaultValue: 1, onValueChange })

      type(input, '40')
      increment.click()

      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([40, 41])
      await flush()
      expect(input.value).toBe('41')
    })

    it('takes a controlled value the parent changed in the same task', async () => {
      const onValueChange = vi.fn()
      const { input } = await render({ controlled: true, value: 2, onValueChange })

      key(input, 'ArrowUp')
      key(input, 'ArrowUp')

      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([3, 4])
      await flush()
      expect(input.value).toBe('4')
    })
  })

  describe('translated upstream tests', () => {
    // React's `act` flushes between events; here a key press that must not be handled is dispatched
    // directly, and `dispatchEvent` returns `false` when its default was prevented.
    it('allows navigation keys and does not prevent their default behavior', async () => {
      const { input } = await render()
      type(input, '123')

      for (const name of ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter']) {
        expect(key(input, name)).toBe(true)
      }
    })

    it('does not prevent native caret movement for Home/End without min/max', async () => {
      const { input } = await render({ defaultValue: 5 })

      for (const name of ['Home', 'End']) {
        expect(key(input, name)).toBe(true)
      }
      expect(input.value).toBe('5')
    })

    it('does not swallow non-printing keys it does not handle', async () => {
      const { input } = await render({ defaultValue: 5 })

      for (const name of ['PageUp', 'PageDown', 'Insert', 'F5']) {
        expect(key(input, name)).toBe(true)
      }
    })

    // Upstream passes `value={NaN}` and expects React's dev warning `Received NaN for the value
    // attribute`; Svelte has no such warning, so only the behavior is kept.
    it('does not report a change when blurring a NaN value', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const { input } = await render({ value: NaN, onValueChange, onValueCommitted })

      input.focus()
      input.blur()
      await flush()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    // Upstream's `onChange` is the native `input` event in Svelte (`oninput`).
    it('ignores an input whose native default was already prevented', async () => {
      const onValueChange = vi.fn()
      const { input } = await render({
        defaultValue: 5,
        onValueChange,
        inputProps: { oninput: (event: Event) => event.preventDefault() },
      })

      input.focus()
      expect(type(input, '9')).toBe(false)
      await flush()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(input.value).toBe('5')
    })
  })

  describe('text entry', () => {
    it('puts back the previous text when the typed character is never accepted', async () => {
      const { input } = await render({ defaultValue: 12 })

      type(input, '12a')
      await flush()

      expect(input.value).toBe('12')
    })

    it('keeps the caret after pasted text', async () => {
      const { input } = await render({ defaultValue: 123 })
      input.focus()
      input.setSelectionRange(1, 2)

      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => '9' } })
      input.dispatchEvent(event)

      expect(input.value).toBe('193')
      expect(input.selectionStart).toBe(2)
      expect(input.selectionEnd).toBe(2)
    })
  })
})
