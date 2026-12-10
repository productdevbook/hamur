/**
 * Upstream OTPField tests the neutral run cannot execute (listed in `neutral/divergences.ts`), by
 * hand, with the same assertions.
 */
import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { OTPField } from '../src/otp-field'
import { fireEvent, render, screen } from './helpers'

const SLOTS = `
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
`

describe('OTPField, upstream tests translated by hand', () => {
  it('submits the hidden input form when the inputs are portaled', async () => {
    @Component({
      imports: [OTPField],
      template: `
        <form (submit)="onSubmit($event)">
          <div hamurOtpFieldRoot [length]="6" autoSubmit>${SLOTS}</div>
        </form>
      `,
    })
    class Portaled {
      onSubmit = vi.fn((event: Event) => {
        event.preventDefault()
      })
    }
    const { component, flush } = await render(Portaled)
    const slots = screen.getAllByRole<HTMLInputElement>('textbox')
    // The slots are portaled out of the form.
    slots.forEach((slot) => document.body.append(slot))
    const [firstInput] = slots
    expect(firstInput.form).toBe(null)

    await fireEvent.input(firstInput, { target: { value: '123456' } })
    await flush()

    expect(component.onSubmit).toHaveBeenCalledTimes(1)
  })
})
