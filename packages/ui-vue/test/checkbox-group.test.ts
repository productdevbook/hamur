import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { Checkbox } from '../src/checkbox'
import { CheckboxGroup } from '../src/checkbox-group'
import { Field } from '../src/field'
import { render, screen } from './upstream/helpers'

describe('CheckboxGroup (Vue)', () => {
  it('supports v-model:value and reports the value as upstream does', async () => {
    const value = ref<string[]>([])
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(
        CheckboxGroup,
        {
          value: value.value,
          onValueChange,
          'onUpdate:value': (next: string[]) => {
            value.value = next
          },
        },
        () => [
          h(Checkbox.Root, { value: 'a', 'data-testid': 'a' }),
          h(Checkbox.Root, { value: 'b', 'data-testid': 'b' }),
        ],
      ),
    )

    await user.click(screen.getByTestId('b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['b'])
    expect(value.value).toEqual(['b'])
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
  })

  it('does not commit a canceled change', async () => {
    const value = ref<string[]>([])
    const { user } = await render(() =>
      h(
        CheckboxGroup,
        {
          onValueChange: (_next: string[], details: { cancel(): void }) => details.cancel(),
          'onUpdate:value': (next: string[]) => {
            value.value = next
          },
        },
        () => h(Checkbox.Root, { value: 'a', 'data-testid': 'a' }),
      ),
    )

    await user.click(screen.getByTestId('a'))
    expect(value.value).toEqual([])
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
  })

  it('keeps the parent aria-controls current as children register and leave', async () => {
    const showB = ref(true)
    await render(() =>
      h(CheckboxGroup, { allValues: ['a', 'b'] }, () => [
        h(Checkbox.Root, { parent: true, 'data-testid': 'parent' }),
        h(Checkbox.Root, { value: 'a', 'data-testid': 'a' }),
        showB.value ? h(Checkbox.Root, { value: 'b', 'data-testid': 'b' }) : null,
      ]),
    )

    const controls = () => screen.getByTestId('parent').getAttribute('aria-controls')
    await vi.waitFor(() => {
      expect(controls()).toBe(`${screen.getByTestId('a').id} ${screen.getByTestId('b').id}`)
    })

    showB.value = false
    await vi.waitFor(() => {
      expect(controls()).toBe(screen.getByTestId('a').id)
    })
  })

  it('ticks every child from the parent and marks the Field filled', async () => {
    const { user } = await render(() =>
      h(Field.Root, { 'data-testid': 'field' }, () =>
        h(CheckboxGroup, { allValues: ['a', 'b'] }, () => [
          h(Checkbox.Root, { parent: true, 'data-testid': 'parent' }),
          h(Checkbox.Root, { value: 'a', 'data-testid': 'a' }),
          h(Checkbox.Root, { value: 'b', 'data-testid': 'b' }),
        ]),
      ),
    )
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')

    await user.click(screen.getByTestId('parent'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('parent')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
  })

  it('disables its checkboxes', async () => {
    await render(() =>
      h(CheckboxGroup, { disabled: true }, () =>
        h(Checkbox.Root, { value: 'a', 'data-testid': 'a' }),
      ),
    )
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
    expect(screen.getByRole('group')).toHaveAttribute('data-disabled')
  })
})
