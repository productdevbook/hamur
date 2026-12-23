import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { DurationField } from '../src/duration-field'
import { render, screen } from './upstream/helpers'

describe('DurationField (Vue)', () => {
  it('reports the duration and keeps the unit word with its number', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(
        DurationField.Root,
        {
          'aria-label': 'Length',
          name: 'length',
          largestUnit: 'days',
          defaultValue: 'P1D',
          onValueChange,
        },
        () => h(DurationField.Input),
      ),
    )
    const word = () => document.querySelector('span[data-type="literal"]')!.textContent!.trim()
    const hidden = document.querySelector<HTMLInputElement>('input[name="length"]')!
    expect(word()).toBe('day')
    expect(hidden.value).toBe('P1D')
    await user.click(screen.getByRole('spinbutton', { name: /day/ }))
    await user.keyboard('{ArrowUp}')
    expect(onValueChange.mock.calls[0][0]).toBe('P2D')
    expect(hidden.value).toBe('P2D')
    expect(word()).toBe('days')
  })
})
