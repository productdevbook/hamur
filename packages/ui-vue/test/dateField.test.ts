import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { DateField } from '../src/date-field'
import { DateTimeField } from '../src/date-time-field'
import { Field } from '../src/field'
import { TimeField } from '../src/time-field'
import { render, screen } from './upstream/helpers'

const segment = (name: RegExp) => screen.getByRole('spinbutton', { name })

describe('DateField (Vue)', () => {
  it('supports v-model:value', async () => {
    const value = ref<string | null>('2026-11-07')
    const { user } = await render(() =>
      h(
        DateField.Root,
        {
          'aria-label': 'Birthday',
          value: value.value,
          'onUpdate:value': (next: string | null) => {
            value.value = next
          },
        },
        () => h(DateField.Input),
      ),
    )
    expect(segment(/day/)).toHaveValue('7')
    await user.click(segment(/day/))
    await user.keyboard('{ArrowUp}')
    expect(value.value).toBe('2026-11-08')
    expect(segment(/day/)).toHaveValue('8')

    value.value = '2027-01-02'
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve))
    expect(segment(/year/)).toHaveValue('2027')
    expect(segment(/month/)).toHaveValue('1')
  })

  it('types an uncontrolled date and submits it in the hidden input', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(DateField.Root, { 'aria-label': 'Birthday', name: 'birthday', onValueChange }, () =>
        h(DateField.Input),
      ),
    )
    const hidden = document.querySelector<HTMLInputElement>('input[name="birthday"]')!
    expect(hidden.value).toBe('')
    await user.click(segment(/month/))
    await user.keyboard('11072026')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    expect(hidden.value).toBe('2026-11-07')
    expect(segment(/year/)).toHaveFocus()
    // The segments carry no name: only the hidden input is submitted.
    expect(document.querySelectorAll('input[name]')).toHaveLength(1)
  })

  it('does not change the value when valueChange cancels', async () => {
    const onValueChange = vi.fn((_value: string | null, details: any) => details.cancel())
    const { user } = await render(() =>
      h(
        DateField.Root,
        { 'aria-label': 'Birthday', defaultValue: '2026-11-07', name: 'b', onValueChange },
        () => h(DateField.Input),
      ),
    )
    await user.click(segment(/day/))
    await user.keyboard('{ArrowUp}')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(document.querySelector<HTMLInputElement>('input[name="b"]')!.value).toBe('2026-11-07')
  })

  it('is named by a Field label and points the segments at the description', async () => {
    await render(() =>
      h(Field.Root, null, () => [
        h(Field.Label, { nativeLabel: false, render: h('div') }, () => 'Birthday'),
        h(DateField.Root, null, () => h(DateField.Input)),
        h(Field.Description, null, () => 'Day you were born'),
      ]),
    )
    const group = screen.getByRole('group')
    expect(group).toHaveAccessibleName(/Birthday/)
    expect(group).not.toHaveAttribute('aria-describedby')
    expect(segment(/month/)).toHaveAccessibleName(/Birthday/)
    expect(segment(/month/)).toHaveAccessibleDescription('Day you were born')
  })

  it('renders the segments through the scoped slot', async () => {
    await render(() =>
      h(DateField.Root, { 'aria-label': 'Birthday', locale: 'de-DE' }, () =>
        h(DateField.Input, null, ({ segments }: any) =>
          segments.map((item: any) =>
            h(DateField.Segment, { key: item.index, segment: item, class: 'segment' }),
          ),
        ),
      ),
    )
    const rendered = [...document.querySelectorAll('.segment')]
    expect(rendered.map((element) => element.getAttribute('data-type'))).toEqual([
      'day',
      'literal',
      'month',
      'literal',
      'year',
    ])
    expect(rendered[1].tagName).toBe('SPAN')
    expect(rendered[1]).toHaveAttribute('aria-hidden', 'true')
  })

  it('clears the value with Clear', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(
        DateField.Root,
        { 'aria-label': 'Birthday', defaultValue: '2026-11-07', onValueChange },
        () => [h(DateField.Input), h(DateField.Clear)],
      ),
    )
    const root = screen.getByRole('group')
    expect(root).toHaveAttribute('data-filled')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(root).toHaveAttribute('data-empty')
    expect(segment(/day/)).toHaveValue('')
  })
})

describe('TimeField and DateTimeField (Vue)', () => {
  it('edits a time with a 24-hour cycle', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(TimeField.Root, { 'aria-label': 'Alarm', hourCycle: 24, onValueChange }, () =>
        h(TimeField.Input),
      ),
    )
    await user.click(segment(/hour/))
    await user.keyboard('1430')
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('14:30')
  })

  it('emits incompleteChange with the typed parts', async () => {
    const onIncompleteChange = vi.fn()
    const { user } = await render(() =>
      h(DateTimeField.Root, { 'aria-label': 'Meeting', onIncompleteChange }, () =>
        h(DateTimeField.Input),
      ),
    )
    await user.click(segment(/month/))
    await user.keyboard('11')
    expect(onIncompleteChange).toHaveBeenCalled()
    expect(onIncompleteChange.mock.calls.at(-1)?.[0]).toMatchObject({ month: 11, day: null })
  })
})
