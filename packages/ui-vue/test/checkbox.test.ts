import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { Checkbox } from '../src/checkbox'
import { Field } from '../src/field'
import { render, screen } from './upstream/helpers'

describe('Checkbox (Vue)', () => {
  it('keeps the hidden checkbox input element when the unticked value input leaves', async () => {
    const { user } = await render(() =>
      h(Checkbox.Root, { name: 'news', value: 'yes', uncheckedValue: 'no' }),
    )
    const input = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    expect(document.querySelector('input[type="hidden"]')).not.toBe(null)

    await user.click(screen.getByRole('checkbox'))
    expect(document.querySelector('input[type="hidden"]')).toBe(null)
    expect(document.querySelector('input[type="checkbox"]')).toBe(input)
    expect(input.isConnected).toBe(true)
  })

  it('supports v-model:checked', async () => {
    const checked = ref(false)
    const { user } = await render(() =>
      h(Checkbox.Root, {
        checked: checked.value,
        'onUpdate:checked': (next: boolean) => {
          checked.value = next
        },
      }),
    )
    const root = screen.getByRole('checkbox')
    expect(root).toHaveAttribute('aria-checked', 'false')

    await user.click(root)
    expect(checked.value).toBe(true)
    expect(root).toHaveAttribute('aria-checked', 'true')
  })

  it('snaps the hidden input back when a controlled parent keeps the value', async () => {
    const onCheckedChange = vi.fn()
    const { user } = await render(() => h(Checkbox.Root, { checked: false, onCheckedChange }))
    const root = screen.getByRole('checkbox')
    const input = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!

    await user.click(root)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(root).toHaveAttribute('aria-checked', 'false')
    expect(input.checked).toBe(false)
  })

  it('snaps the hidden input back when onCheckedChange cancels the change', async () => {
    const { user } = await render(() =>
      h(Checkbox.Root, {
        onCheckedChange: (_checked: boolean, details: { cancel(): void }) => details.cancel(),
      }),
    )
    const input = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!

    await user.click(screen.getByRole('checkbox'))
    expect(input.checked).toBe(false)
  })

  it('renders the indicator only while ticked, and keeps it with keepMounted', async () => {
    const { user } = await render(() => [
      h(Checkbox.Root, { 'data-testid': 'a' }, () =>
        h(Checkbox.Indicator, { 'data-testid': 'indicator-a' }),
      ),
      h(Checkbox.Root, { 'data-testid': 'b' }, () =>
        h(Checkbox.Indicator, { 'data-testid': 'indicator-b', keepMounted: true }),
      ),
    ])
    expect(screen.queryByTestId('indicator-a')).toBe(null)
    expect(screen.getByTestId('indicator-b')).toHaveAttribute('data-unchecked')

    await user.click(screen.getByTestId('a'))
    expect(screen.getByTestId('indicator-a')).toHaveAttribute('data-checked')
  })

  it('shows data-indeterminate instead of data-checked and sets the input property', async () => {
    await render(() => h(Checkbox.Root, { indeterminate: true, checked: true }))
    const root = screen.getByRole('checkbox')
    expect(root).toHaveAttribute('aria-checked', 'mixed')
    expect(root).toHaveAttribute('data-indeterminate')
    expect(root).not.toHaveAttribute('data-checked')
    expect(document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.indeterminate).toBe(
      true,
    )
  })

  it('marks a Field filled while ticked', async () => {
    const { user } = await render(() =>
      h(Field.Root, { 'data-testid': 'field' }, () => h(Checkbox.Root)),
    )
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
  })
})
