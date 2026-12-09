import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { NumberField } from '../../src/number-field'
import { act, flush, render, screen } from './helpers'

function field(rootProps: Record<string, unknown> = {}, inputProps: Record<string, unknown> = {}) {
  return h(NumberField.Root, rootProps, () => [
    h(NumberField.Input, inputProps),
    h(NumberField.Increment, null, () => '+'),
    h(NumberField.Decrement, null, () => '-'),
  ])
}

/**
 * Translations of upstream tests the neutral run cannot execute (`numberFieldHarness`): the
 * assertions are upstream's.
 */
describe('<NumberField /> (translated upstream tests)', () => {
  it('does not report a change when blurring a NaN value', async () => {
    // Upstream also expects React's "Received NaN for the `value` attribute" warning
    // (`toErrorDev`); Vue renders the value as text and warns about nothing.
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()

    await render(() =>
      h(NumberField.Root, { value: NaN, onValueChange, onValueCommitted }, () =>
        h(NumberField.Input),
      ),
    )

    const input = screen.getByRole('textbox')
    await act(async () => input.focus())
    domFireEvent.blur(input)
    await flush()

    expect(onValueChange).not.toHaveBeenCalled()
    expect(onValueCommitted).not.toHaveBeenCalled()
  })

  it('ignores a change whose native default was already prevented', async () => {
    // React's `onChange` is the `input` event; Vue's `onChange` is the native `change` event.
    const onValueChange = vi.fn()

    await render(() =>
      h(NumberField.Root, { defaultValue: 5, onValueChange }, () =>
        h(NumberField.Input, { onInput: (event: Event) => event.preventDefault() }),
      ),
    )

    const input = screen.getByRole<HTMLInputElement>('textbox')
    await act(async () => input.focus())
    domFireEvent.input(input, { target: { value: '9' }, cancelable: true })
    await flush()

    expect(input).toHaveValue('5')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: 'should allow navigation keys and not prevent their default behavior',
      defaultValue: undefined,
      keys: ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'],
    },
    {
      name: 'does not prevent native caret movement for Home/End without min/max',
      defaultValue: 5,
      keys: ['Home', 'End'],
    },
    {
      name: 'does not swallow non-printing keys it does not handle',
      defaultValue: 5,
      keys: ['PageUp', 'PageDown', 'Insert', 'F5'],
    },
  ])('$name', async ({ defaultValue, keys }) => {
    await render(() => h(NumberField.Root, { defaultValue }, () => h(NumberField.Input)))
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.focus()
    if (defaultValue === undefined) {
      domFireEvent.input(input, { target: { value: '123' } })
      await flush()
    }

    for (const key of keys) {
      // `fireEvent` returns `false` when the event's default action was prevented.
      expect(domFireEvent.keyDown(input, { key })).toBe(true)
      await flush()
    }
    if (defaultValue !== undefined) {
      expect(input).toHaveValue(String(defaultValue))
    }
  })
})

describe('<NumberField /> (live state)', () => {
  it('steps from the latest value when buttons are clicked in one task', async () => {
    const onValueChange = vi.fn()
    await render(() => field({ defaultValue: 0, onValueChange }))
    const increment = screen.getByLabelText('Increase')

    increment.click()
    increment.click()
    increment.click()

    // Nothing rendered yet: Vue updates in a microtask.
    expect(screen.getByRole('textbox')).toHaveValue('3')
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([1, 2, 3])
    await flush()
    expect(screen.getByRole('textbox')).toHaveValue('3')
  })

  it('steps a controlled value from the latest value before the parent rendered', async () => {
    const value = ref<number | null>(0)
    const Controlled = defineComponent(
      () => () =>
        h(
          NumberField.Root,
          {
            value: value.value,
            onValueChange: (next: number | null) => {
              value.value = next
            },
          },
          () => [h(NumberField.Input), h(NumberField.Increment, null, () => '+')],
        ),
    )
    await render(() => h(Controlled))
    const increment = screen.getByLabelText('Increase')

    increment.click()
    increment.click()

    expect(value.value).toBe(2)
    await flush()
    expect(screen.getByRole('textbox')).toHaveValue('2')
  })

  it('reads each typed value in order when input events come back to back', async () => {
    const onValueChange = vi.fn()
    await render(() => field({ onValueChange }))
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.focus()

    for (const text of ['1', '12', '123']) {
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }

    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([1, 12, 123])
    expect(input).toHaveValue('123')
    await flush()
    expect(input).toHaveValue('123')
  })

  it('shows the state again when a typed character is rejected', async () => {
    await render(() => field({ defaultValue: 12 }))
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.focus()

    input.value = '12a'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(input).toHaveValue('12')
    await flush()
    expect(input).toHaveValue('12')
  })

  it('does not step from a stale value after a canceled change', async () => {
    const onValueChange = vi.fn((_value: number | null, details: { cancel(): void }) => {
      details.cancel()
    })
    await render(() => field({ defaultValue: 5, onValueChange }))
    const increment = screen.getByLabelText('Increase')

    increment.click()
    increment.click()

    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([6, 6])
    await flush()
    expect(screen.getByRole('textbox')).toHaveValue('5')
  })
})
