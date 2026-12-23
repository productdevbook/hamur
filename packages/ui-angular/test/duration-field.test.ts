import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DurationField } from '../src/duration-field'
import { flush, render, screen } from './helpers'

describe('DurationField', () => {
  it('reports the duration and keeps the unit word with its number', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [DurationField],
      template: `<div
        hamurDurationFieldRoot
        aria-label="Length"
        name="length"
        largestUnit="days"
        defaultValue="P1D"
        (valueChange)="onValueChange($event)"
      >
        <div hamurDurationFieldInput></div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const word = () => document.querySelector('span[data-type="literal"]')!.textContent!.trim()
    const hidden = document.querySelector<HTMLInputElement>('input[name="length"]')!
    expect(word()).toBe('day')
    expect(hidden.value).toBe('P1D')
    const user = userEvent.setup()
    await user.click(screen.getByRole('spinbutton', { name: /day/ }))
    await user.keyboard('{ArrowUp}')
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('P2D')
    expect(hidden.value).toBe('P2D')
    expect(word()).toBe('days')
  })
})
