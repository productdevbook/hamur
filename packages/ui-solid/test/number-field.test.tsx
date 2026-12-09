import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { NumberField } from '../src/number-field'

// Translations of the upstream tests the neutral layer cannot run (see `numberFieldDivergences`
// in `test/neutral/divergences.ts`), with the same assertions.
function keyDown(input: HTMLInputElement, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  // `dispatchEvent` returns `false` when the event's default action was prevented.
  return input.dispatchEvent(event)
}

function mount(defaultValue?: number) {
  const { container } = render(() => (
    <NumberField.Root defaultValue={defaultValue}>
      <NumberField.Input />
    </NumberField.Root>
  ))
  return container.querySelector('input[type="text"]') as HTMLInputElement
}

describe('NumberField.Input keys', () => {
  it('allows navigation keys and does not prevent their default behavior', () => {
    const input = mount()
    input.focus()
    input.value = '123'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    flush()

    for (const key of ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter']) {
      expect(keyDown(input, key)).toBe(true)
    }
  })

  it('does not prevent native caret movement for Home/End without min/max', () => {
    const input = mount(5)
    input.focus()

    for (const key of ['Home', 'End']) {
      expect(keyDown(input, key)).toBe(true)
    }
    expect(input.value).toBe('5')
  })

  it('does not swallow non-printing keys it does not handle', () => {
    const input = mount(5)
    input.focus()

    for (const key of ['PageUp', 'PageDown', 'Insert', 'F5']) {
      expect(keyDown(input, key)).toBe(true)
    }
  })

  it('prevents the default of a key that steps the value', () => {
    const input = mount(5)
    input.focus()
    expect(keyDown(input, 'ArrowUp')).toBe(false)
    flush()
    expect(input.value).toBe('6')
  })
})

describe('NumberField.Input blur', () => {
  it('does not report a change when blurring a NaN value', () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = render(() => (
      <NumberField.Root
        value={Number.NaN}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))
    const input = container.querySelector('input[type="text"]') as HTMLInputElement
    input.focus()
    input.dispatchEvent(new FocusEvent('blur'))
    flush()

    expect(onValueChange).not.toHaveBeenCalled()
    expect(onValueCommitted).not.toHaveBeenCalled()
  })
})

describe('NumberField.ScrubAreaCursor', () => {
  it('renders in the body with the root state and its props while scrubbing', async () => {
    // jsdom has no pointer lock.
    document.body.requestPointerLock = () => Promise.resolve()
    try {
      const { container } = render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="area">
            <NumberField.ScrubAreaCursor data-testid="cursor" class="cursor" />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ))
      const area = container.querySelector('[data-testid="area"]') as HTMLElement
      expect(document.querySelector('[data-testid="cursor"]')).toBe(null)

      area.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 }),
      )
      flush()
      await Promise.resolve()
      flush()

      const cursor = document.querySelector('[data-testid="cursor"]') as HTMLElement
      expect(cursor.parentElement).toBe(document.body)
      expect(cursor.className).toBe('cursor')
      expect(cursor.getAttribute('role')).toBe('presentation')
      expect(cursor.hasAttribute('data-scrubbing')).toBe(true)
      expect(cursor.style.position).toBe('fixed')
    } finally {
      delete (document.body as Partial<HTMLElement>).requestPointerLock
    }
  })
})
