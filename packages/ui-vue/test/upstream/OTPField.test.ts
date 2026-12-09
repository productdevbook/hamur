import { describe, expect, it, vi } from 'vitest'
import { Teleport, defineComponent, h, ref } from 'vue'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { OTPField } from '../../src/otp-field'
import { flush, render, screen } from './helpers'

const OTP_LENGTH = 6

function otp(rootProps: Record<string, unknown> = {}) {
  return h(OTPField.Root, { length: OTP_LENGTH, ...rootProps }, () =>
    Array.from({ length: OTP_LENGTH }, (_, index) => h(OTPField.Input, { key: index })),
  )
}

function getValues() {
  return screen
    .getAllByRole<HTMLInputElement>('textbox')
    .map((input) => input.value)
    .join('')
}

function typeInto(input: HTMLInputElement, text: string) {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * Translations of upstream tests the neutral run cannot execute (`otpFieldHarness`): the
 * assertions are upstream's.
 */
describe('<OTPField /> (translated upstream tests)', () => {
  // `ReactDOM.createPortal` is `Teleport` here. A `render` function cannot hand its children to a
  // `Teleport`, so the portaled root is a component that takes them as its slot.
  const PortaledDiv = defineComponent({
    inheritAttrs: false,
    setup:
      (_props, { attrs, slots }) =>
      () =>
        h(Teleport, { to: document.body }, [h('div', attrs, slots.default?.())]),
  })

  it.each([
    {
      name: 'the root is portaled through render',
      renderOTPField: () =>
        otp({ autoSubmit: true, render: (props: object) => h(PortaledDiv, props) }),
    },
    {
      name: 'the inputs are portaled',
      renderOTPField: () =>
        h(OTPField.Root, { length: OTP_LENGTH, autoSubmit: true }, () =>
          h(
            Teleport,
            { to: document.body },
            Array.from({ length: OTP_LENGTH }, (_, index) => h(OTPField.Input, { key: index })),
          ),
        ),
    },
  ])('submits the hidden input form when $name', async ({ renderOTPField }) => {
    const handleSubmit = vi.fn((event: Event) => {
      event.preventDefault()
    })

    await render(() => h('form', { onSubmit: handleSubmit }, [renderOTPField()]))

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(firstInput.form).toBe(null)

    domFireEvent.input(firstInput, { target: { value: '123456' } })
    await flush()

    expect(handleSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('<OTPField /> (live state)', () => {
  it('moves focus to the next slot before the next event of the same task', async () => {
    const onValueChange = vi.fn()
    await render(() => otp({ onValueChange }))
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0].focus()

    typeInto(inputs[0], '1')
    expect(inputs[1]).toHaveFocus()
    typeInto(inputs[1], '2')
    expect(inputs[2]).toHaveFocus()
    typeInto(inputs[2], '3')

    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['1', '12', '123'])
    expect(getValues()).toBe('123')
    await flush()
    expect(getValues()).toBe('123')
    expect(inputs[3]).toHaveFocus()
  })

  it('reports the completion once, when the last slot is filled', async () => {
    const onValueComplete = vi.fn()
    await render(() => otp({ defaultValue: '12345', onValueComplete }))
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[5].focus()

    typeInto(inputs[5], '6')

    expect(onValueComplete).toHaveBeenCalledTimes(1)
    expect(onValueComplete.mock.calls[0][0]).toBe('123456')
    await flush()
    expect(onValueComplete).toHaveBeenCalledTimes(1)
  })

  it('reports rejected characters before the value changes', async () => {
    const calls: string[] = []
    await render(() =>
      otp({
        onValueInvalid: () => calls.push('invalid'),
        onValueChange: () => calls.push('change'),
      }),
    )
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0].focus()

    typeInto(inputs[0], '1a')
    await flush()

    expect(calls).toEqual(['invalid', 'change'])
    expect(getValues()).toBe('1')
  })

  it('keeps the controlled value when the parent rejects a change', async () => {
    const value = ref('12')
    const Controlled = defineComponent(
      () => () => otp({ value: value.value, onValueChange: () => {} }),
    )
    await render(() => h(Controlled))
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[2].focus()

    typeInto(inputs[2], '9')
    await flush()

    expect(getValues()).toBe('12')
    expect(inputs[2]).toHaveFocus()
  })

  it('steps a controlled value from the latest value before the parent rendered', async () => {
    const value = ref('')
    const Controlled = defineComponent(
      () => () =>
        otp({
          value: value.value,
          onValueChange: (next: string) => {
            value.value = next
          },
        }),
    )
    await render(() => h(Controlled))
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0].focus()

    typeInto(inputs[0], '1')
    typeInto(inputs[0], '2')

    expect(value.value).toBe('2')
    typeInto(inputs[1], '3')
    expect(value.value).toBe('23')
    await flush()
    expect(getValues()).toBe('23')
  })
})
