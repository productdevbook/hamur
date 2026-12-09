import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Field } from '../../src/field'
import { Input } from '../../src/input'
import { describeConformance } from './describeConformance'
import { render, screen } from './helpers'

describe('<Input />', () => {
  describeConformance(
    (props) => h(Input, props),
    () => ({ refInstanceof: window.HTMLInputElement }),
  )

  it('renders an input and reports typed values through onValueChange', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() => h(Input, { defaultValue: 'a', onValueChange }))
    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(input.value).toBe('a')
    await user.type(input, 'b')
    expect(onValueChange).toHaveBeenCalledWith('ab', expect.anything())
  })

  it('shows a controlled value that follows the parent', async () => {
    const { user, setProps } = await render(
      (props: { value: string }) =>
        h(Input, {
          value: props.value,
          onValueChange: (value: string) => {
            props.value = value.toUpperCase()
          },
        }),
      { value: 'a' },
    )
    const input = screen.getByRole<HTMLInputElement>('textbox')
    await user.type(input, 'b')
    expect(input.value).toBe('AB')
    await setProps({ value: 'z' })
    expect(input.value).toBe('z')
  })

  it('works with Field: takes its name, disabled state and label', async () => {
    await render(() =>
      h(Field.Root, { name: 'email', disabled: true }, () => [
        h(Field.Label, null, () => 'Email'),
        h(Input),
      ]),
    )
    const input = screen.getByLabelText('Email')
    expect(input).toBeDisabled()
    expect(input).toHaveAttribute('name', 'email')
    expect(input).toHaveAttribute('data-disabled')
  })
})
