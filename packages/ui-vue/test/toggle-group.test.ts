import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { render, screen } from './upstream/helpers'

describe('ToggleGroup (Vue)', () => {
  it('supports v-model:value and presses one toggle at a time by default', async () => {
    const value = ref<string[]>(['one'])
    const { user } = await render(() =>
      h(
        ToggleGroup,
        {
          value: value.value,
          'onUpdate:value': (next: string[]) => {
            value.value = next
          },
        },
        () => [
          h(Toggle, { value: 'one', 'data-testid': 'one' }),
          h(Toggle, { value: 'two', 'data-testid': 'two' }),
        ],
      ),
    )

    await user.click(screen.getByTestId('two'))
    expect(value.value).toEqual(['two'])
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('two')).toHaveAttribute('aria-pressed', 'true')
  })

  it('presses several toggles with multiple', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(ToggleGroup, { multiple: true, onValueChange }, () => [
        h(Toggle, { value: 'one', 'data-testid': 'one' }),
        h(Toggle, { value: 'two', 'data-testid': 'two' }),
      ]),
    )

    await user.click(screen.getByTestId('one'))
    await user.click(screen.getByTestId('two'))
    expect(onValueChange.mock.lastCall?.[0]).toEqual(['one', 'two'])
    expect(screen.getByRole('group')).toHaveAttribute('data-multiple')
  })

  it('does not change the value when a toggle cancels its change', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(ToggleGroup, { onValueChange }, () =>
        h(Toggle, {
          value: 'one',
          'data-testid': 'one',
          onPressedChange: (_pressed: boolean, details: { cancel(): void }) => details.cancel(),
        }),
      ),
    )

    await user.click(screen.getByTestId('one'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'false')
  })

  it('moves focus with the arrow keys, Home and End', async () => {
    const { user } = await render(() =>
      h(ToggleGroup, null, () => [
        h(Toggle, { value: 'one', 'data-testid': 'one' }),
        h(Toggle, { value: 'two', 'data-testid': 'two' }),
        h(Toggle, { value: 'three', 'data-testid': 'three' }),
      ]),
    )
    const [one, two, three] = ['one', 'two', 'three'].map((id) => screen.getByTestId(id))

    await user.tab()
    expect(one).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(two).toHaveFocus()
    await user.keyboard('{End}')
    expect(three).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(one).toHaveFocus()
    await user.keyboard('{Home}')
    expect(one).toHaveFocus()
  })

  it('disables its toggles', async () => {
    await render(() =>
      h(ToggleGroup, { disabled: true }, () => h(Toggle, { value: 'one', 'data-testid': 'one' })),
    )
    expect(screen.getByRole('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('one')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('one')).toHaveAttribute('aria-disabled', 'true')
  })
})
