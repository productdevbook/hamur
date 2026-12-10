import { mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OTPFieldFixture from './fixtures/OTPFieldFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}, target: Element = document.body) {
  const container = document.createElement('div')
  target.append(container)
  const app = mount(OTPFieldFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const inputs = () => Array.from(container.querySelectorAll<HTMLInputElement>('input[type=text]'))
  return {
    container,
    root: container.querySelector<HTMLElement>('[data-testid="root"]')!,
    // The slots, not the hidden input that holds the whole value.
    slots: () =>
      Array.from(container.querySelectorAll<HTMLInputElement>('[data-testid^="input-"]')),
    inputs,
  }
}

function type(input: HTMLInputElement, text: string) {
  input.value = text
  return input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
}

function key(input: HTMLElement, name: string) {
  return input.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
}

function paste(input: HTMLInputElement, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  return input.dispatchEvent(event)
}

const values = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls.map((call) => call[0])

describe('Svelte OTPField', () => {
  it('renders the group, the slots and the hidden input with their attributes', async () => {
    const { root, slots, container } = await render({ id: 'code', name: 'otp', required: true })

    expect(root.getAttribute('role')).toBe('group')
    const inputs = slots()
    expect(inputs.map((input) => input.id)).toEqual([
      'code',
      'code-2',
      'code-3',
      'code-4',
      'code-5',
      'code-6',
    ])
    expect(inputs[0].getAttribute('autocomplete')).toBe('one-time-code')
    expect(inputs[1].getAttribute('autocomplete')).toBe('off')
    expect(inputs[0].maxLength).toBe(6)
    expect(inputs[1].hasAttribute('maxlength')).toBe(false)
    expect(inputs.map((input) => input.tabIndex)).toEqual([0, -1, -1, -1, -1, -1])
    expect(inputs.every((input) => input.getAttribute('pattern') === '\\d{1}')).toBe(true)

    const hidden = container.querySelector<HTMLInputElement>('input[name="otp"]')!
    expect(hidden.getAttribute('minlength')).toBe('6')
    expect(hidden.getAttribute('maxlength')).toBe('6')
    expect(hidden.getAttribute('pattern')).toBe('\\d{6}')
  })

  describe('rapid back-to-back input', () => {
    it.each([{ controlled: false }, { controlled: true }])(
      'moves focus on with each digit typed in one task (controlled: $controlled)',
      async ({ controlled }) => {
        const onValueChange = vi.fn()
        const { slots } = await render({
          controlled,
          value: controlled ? '' : undefined,
          onValueChange,
        })
        const inputs = slots()
        inputs[0].focus()

        // No flush between the digits: each lands in the slot the previous one moved focus to.
        type(document.activeElement as HTMLInputElement, '1')
        expect(document.activeElement).toBe(inputs[1])
        type(document.activeElement as HTMLInputElement, '2')
        expect(document.activeElement).toBe(inputs[2])
        type(document.activeElement as HTMLInputElement, '3')

        expect(values(onValueChange)).toEqual(['1', '12', '123'])
        await flush()
        expect(inputs.map((input) => input.value).join('')).toBe('123')
        expect(document.activeElement).toBe(inputs[3])
      },
    )

    it('deletes from the end with Backspace presses dispatched in one task', async () => {
      const onValueChange = vi.fn()
      const { slots } = await render({ defaultValue: '123', onValueChange })
      const inputs = slots()
      inputs[3].focus()

      expect(key(document.activeElement as HTMLElement, 'Backspace')).toBe(false)
      expect(document.activeElement).toBe(inputs[2])
      key(document.activeElement as HTMLElement, 'Backspace')
      key(document.activeElement as HTMLElement, 'Backspace')

      expect(values(onValueChange)).toEqual(['12', '1', ''])
      await flush()
      expect(inputs.map((input) => input.value).join('')).toBe('')
      expect(document.activeElement).toBe(inputs[0])
    })

    it('distributes a paste and an autofill that follow each other', async () => {
      const onValueChange = vi.fn()
      const onValueComplete = vi.fn()
      const { slots, container } = await render({ onValueChange, onValueComplete })
      const inputs = slots()
      inputs[0].focus()

      expect(paste(inputs[0], '12')).toBe(false)
      expect(document.activeElement).toBe(inputs[2])
      paste(document.activeElement as HTMLInputElement, '3456')

      expect(values(onValueChange)).toEqual(['12', '123456'])
      expect(values(onValueComplete)).toEqual(['123456'])
      await flush()
      expect(inputs.map((input) => input.value).join('')).toBe('123456')
      const hidden = container.querySelector<HTMLInputElement>('input[aria-hidden]')!
      expect(hidden.value).toBe('123456')
    })

    it('reports rejected characters before the change they leave', async () => {
      const order: string[] = []
      const { slots } = await render({
        onValueInvalid: () => order.push('invalid'),
        onValueChange: () => order.push('change'),
      })
      const inputs = slots()
      inputs[0].focus()

      paste(inputs[0], '1a2')
      type(document.activeElement as HTMLInputElement, 'b')

      // The paste keeps `12` and rejects `a`; the typed `b` is rejected on its own.
      expect(order).toEqual(['invalid', 'change', 'invalid'])
      await flush()
      expect(inputs.map((input) => input.value).join('')).toBe('12')
    })
  })

  describe('controlled slots', () => {
    it('puts back the character of a slot whose typed text was rejected', async () => {
      const { slots } = await render({ defaultValue: '12' })
      const input = slots()[0]
      input.focus()

      type(input, 'x')
      await flush()

      expect(input.value).toBe('1')
    })

    it('keeps the value when onValueChange cancels the change', async () => {
      const { slots } = await render({
        defaultValue: '1',
        onValueChange: (_value: string, details: { cancel(): void }) => details.cancel(),
      })
      const inputs = slots()
      inputs[1].focus()

      type(inputs[1], '2')
      await flush()

      expect(inputs[1].value).toBe('')
    })
  })

  describe('translated upstream tests', () => {
    // Upstream keys the slots (`key={OTP_LENGTH - length + index}`), which the neutral test tree
    // cannot express; the fixture keys them with a keyed `{#each}`.
    it('keeps focus on the tab stop when leading slots unmount as the value is cleared', async () => {
      const onValueChange = vi.fn()
      const props = $state<Record<string, unknown>>({
        controlled: false,
        trailing: true,
        total: 6,
        length: 6,
        value: '123456',
        onValueChange,
      })
      const { slots } = await render(props)
      const lastInput = slots()[5]
      lastInput.focus()
      expect(document.activeElement).toBe(lastInput)

      props.length = 3
      props.value = ''
      await flush()

      const inputs = slots()
      expect(inputs).toHaveLength(3)
      expect(document.activeElement).toBe(inputs[0])
      expect(inputs[0].getAttribute('tabindex')).toBe('0')
      expect(inputs[2].getAttribute('tabindex')).toBe('-1')
    })

    // Upstream portals the root, or the inputs, with `ReactDOM.createPortal`; moving the elements
    // to the body does the same to the DOM.
    it.each([{ portaled: 'root' }, { portaled: 'inputs' }])(
      'submits the hidden input form when the $portaled is portaled',
      async ({ portaled }) => {
        const handleSubmit = vi.fn((event: Event) => event.preventDefault())
        const form = document.createElement('form')
        form.addEventListener('submit', handleSubmit)
        document.body.append(form)
        cleanups.push(() => form.remove())

        const { root, slots } = await render({ autoSubmit: true }, form)
        const [firstInput] = slots()
        const moved: { element: HTMLElement; parent: Node; next: Node | null }[] = []
        for (const element of portaled === 'root' ? [root] : slots()) {
          moved.push({ element, parent: element.parentNode!, next: element.nextSibling })
          document.body.append(element)
        }
        cleanups.unshift(() => {
          for (const { element, parent, next } of [...moved].reverse()) {
            parent.insertBefore(element, next)
          }
        })

        expect(firstInput.form).toBe(null)

        firstInput.focus()
        await fireEvent.input(firstInput, { target: { value: '123456' } })

        expect(handleSubmit).toHaveBeenCalledTimes(1)
      },
    )

    // Upstream renders on the server; the markup does not depend on it.
    it('renders a hidden validation input with an alphanumeric pattern', async () => {
      const { container } = await render({
        name: 'otp',
        required: true,
        validationType: 'alphanumeric',
      })

      const hidden = container.querySelector<HTMLInputElement>('input[name="otp"]')!
      expect(hidden.getAttribute('pattern')).toBe('[a-zA-Z0-9]{6}')
    })
  })
})
