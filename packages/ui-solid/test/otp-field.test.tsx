import { createSignal, flush, For } from 'solid-js'
import { Portal } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { OTPField } from '../src/otp-field'

// Translations of the upstream tests the neutral layer cannot run (see `otpFieldDivergences`,
// `reactOnly` in `test/neutral/divergences.ts`), with the same assertions.
const LENGTH = 6

function slots() {
  return Array.from({ length: LENGTH }, (_, index) => <OTPField.Input data-slot={index} />)
}

function type(input: HTMLInputElement, text: string) {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  flush()
}

describe('OTPField autoSubmit with portals', () => {
  it('submits the hidden input form when the root is portaled through render', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <OTPField.Root
          length={LENGTH}
          autoSubmit
          render={(props) => (
            <Portal mount={document.body}>
              <div {...props} />
            </Portal>
          )}
        >
          {slots()}
        </OTPField.Root>
      </form>
    ))
    flush()
    const first = document.body.querySelector(
      'input[type="text"][data-slot="0"]',
    ) as HTMLInputElement
    expect(first.form).toBe(null)
    expect(container.querySelector('input[aria-hidden]')).not.toBe(null)

    type(first, '123456')

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('submits the hidden input form when the inputs are portaled', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    render(() => (
      <form onSubmit={onSubmit}>
        <OTPField.Root length={LENGTH} autoSubmit>
          <Portal mount={document.body}>{slots()}</Portal>
        </OTPField.Root>
      </form>
    ))
    flush()
    const first = document.body.querySelector(
      'input[type="text"][data-slot="0"]',
    ) as HTMLInputElement
    expect(first.form).toBe(null)

    type(first, '123456')

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('OTPField slots', () => {
  it('keeps focus on the tab stop when leading slots unmount as the value is cleared', async () => {
    const [length, setLength] = createSignal(LENGTH)
    const [value, setValue] = createSignal('123456')
    const { container } = render(() => (
      <OTPField.Root length={length()} value={value()} onValueChange={() => {}}>
        {/* Keyed by the slot's number, so the leading ones unmount when the length shrinks. */}
        <For each={Array.from({ length: length() }, (_, index) => LENGTH - length() + index)}>
          {(key) => <OTPField.Input data-key={key} />}
        </For>
      </OTPField.Root>
    ))
    flush()

    const inputs = () =>
      Array.from(
        container.querySelectorAll<HTMLInputElement>('input[type="text"]:not([aria-hidden])'),
      )
    const lastInput = inputs()[5]
    lastInput.focus()
    flush()
    expect(document.activeElement).toBe(lastInput)

    setLength(3)
    setValue('')
    flush()
    // The slots leave the list, and the root moves the focus, in microtasks.
    await Promise.resolve()
    await Promise.resolve()

    expect(inputs()).toHaveLength(3)
    expect(document.activeElement).toBe(inputs()[0])
    expect(inputs()[0].getAttribute('tabindex')).toBe('0')
    expect(inputs()[2].getAttribute('tabindex')).toBe('-1')
  })
})
