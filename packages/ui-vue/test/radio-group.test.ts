import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { render, screen } from './upstream/helpers'

describe('RadioGroup (Vue)', () => {
  it('supports v-model:value', async () => {
    const value = ref('a')
    const { user } = await render(() =>
      h(
        RadioGroup,
        {
          value: value.value,
          'onUpdate:value': (next: string) => {
            value.value = next
          },
        },
        () => [h(Radio.Root, { value: 'a' }), h(Radio.Root, { value: 'b', 'data-testid': 'b' })],
      ),
    )

    await user.click(screen.getByTestId('b'))
    expect(value.value).toBe('b')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
  })

  it('keeps one tab stop and moves it with the arrow keys, selecting on focus', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(RadioGroup, { defaultValue: 'a', onValueChange }, () => [
        h(Radio.Root, { value: 'a', 'data-testid': 'a' }),
        h(Radio.Root, { value: 'b', 'data-testid': 'b' }),
        h(Radio.Root, { value: 'c', 'data-testid': 'c' }),
      ]),
    )
    const [a, b, c] = ['a', 'b', 'c'].map((id) => screen.getByTestId(id))
    expect([a, b, c].map((radio) => radio.tabIndex)).toEqual([0, -1, -1])

    await user.tab()
    expect(a).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(b).toHaveFocus()
    expect(b).toHaveAttribute('aria-checked', 'true')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect([a, b, c].map((radio) => radio.tabIndex)).toEqual([-1, 0, -1])
  })

  it('forwards the checked radio input through inputRef and follows a new ref', async () => {
    const first = { current: null as HTMLInputElement | null }
    const second = { current: null as HTMLInputElement | null }
    const { setProps } = await render(
      (props: { inputRef: { current: HTMLInputElement | null } }) =>
        h(RadioGroup, { defaultValue: 'b', inputRef: props.inputRef }, () => [
          h(Radio.Root, { value: 'a' }),
          h(Radio.Root, { value: 'b' }),
        ]),
      { inputRef: first },
    )
    const input = first.current
    expect(input).toHaveAttribute('value', 'b')

    await setProps({ inputRef: second })
    expect(first.current).toBe(null)
    expect(second.current).toBe(input)
  })

  it('renders the group attributes', async () => {
    await render(() =>
      h(RadioGroup, { disabled: true, readOnly: true, required: true }, () =>
        h(Radio.Root, { value: 'a', 'data-testid': 'a' }),
      ),
    )
    const group = screen.getByRole('radiogroup')
    expect(group).toHaveAttribute('aria-disabled', 'true')
    expect(group).toHaveAttribute('aria-readonly', 'true')
    expect(group).toHaveAttribute('aria-required', 'true')
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
  })
})
