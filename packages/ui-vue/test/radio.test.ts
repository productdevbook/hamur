import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { Field } from '../src/field'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { render, screen } from './upstream/helpers'

describe('Radio (Vue)', () => {
  it('renders the upstream attributes and selects on click', async () => {
    const { user } = await render(() =>
      h(RadioGroup, { defaultValue: 'a' }, () => [
        h(Radio.Root, { value: 'a', 'data-testid': 'a' }, () =>
          h(Radio.Indicator, { 'data-testid': 'indicator-a' }),
        ),
        h(Radio.Root, { value: 'b', 'data-testid': 'b' }, () =>
          h(Radio.Indicator, { 'data-testid': 'indicator-b' }),
        ),
      ]),
    )
    const a = screen.getByTestId('a')
    const b = screen.getByTestId('b')
    expect(a).toHaveAttribute('role', 'radio')
    expect(a).toHaveAttribute('aria-checked', 'true')
    expect(a).toHaveAttribute('data-checked')
    expect(b).toHaveAttribute('data-unchecked')
    expect(screen.getByTestId('indicator-a')).toHaveAttribute('data-checked')
    expect(screen.queryByTestId('indicator-b')).toBe(null)

    await user.click(b)
    expect(b).toHaveAttribute('aria-checked', 'true')
    expect(a).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('indicator-b')).toBeInTheDocument()
  })

  it('puts the DOM back when the group rejects the change', async () => {
    const { user } = await render(() =>
      h(
        RadioGroup,
        {
          defaultValue: 'a',
          onValueChange: (_value: string, details: { cancel(): void }) => details.cancel(),
        },
        () => [h(Radio.Root, { value: 'a' }), h(Radio.Root, { value: 'b', 'data-testid': 'b' })],
      ),
    )
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'))

    await user.click(screen.getByTestId('b'))
    expect(inputs.map((input) => input.checked)).toEqual([true, false])
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
  })

  it('marks a Field filled when a radio is checked on mount', async () => {
    await render(() =>
      h(Field.Root, { 'data-testid': 'field' }, () =>
        h(RadioGroup, { defaultValue: 'a' }, () => h(Radio.Root, { value: 'a' })),
      ),
    )
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
  })
})
