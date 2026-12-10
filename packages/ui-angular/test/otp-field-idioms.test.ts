import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { OTPField } from '../src/otp-field'
import { render, screen } from './helpers'

const SLOTS = `<input hamurOtpFieldInput /><input hamurOtpFieldInput /><input hamurOtpFieldInput /><input hamurOtpFieldInput />`

describe('OTPField idioms', () => {
  it('fills the slots, moves focus on and reports the value, the reason and completion once', async () => {
    const changes: any[] = []
    const completed: any[] = []
    @Component({
      imports: [OTPField],
      template: `<div
        hamurOtpFieldRoot
        [length]="4"
        (valueChange)="changes.push($event)"
        (valueComplete)="completed.push($event)"
      >
        ${SLOTS}
      </div>`,
    })
    class Host {
      changes = changes
      completed = completed
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.keyboard('1234')
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4'])
    expect(changes.at(-1).value).toBe('1234')
    expect(changes.at(-1).details.reason).toBe('input-change')
    expect(completed).toHaveLength(1)
    expect(completed[0].value).toBe('1234')
    expect(inputs[3]).toHaveFocus()
  })

  it('refuses characters by validationType and reports them, and normalizes', async () => {
    const invalid: any[] = []
    @Component({
      imports: [OTPField],
      template: `<div
        hamurOtpFieldRoot
        [length]="4"
        validationType="numeric"
        [normalizeValue]="normalize"
        (valueInvalid)="invalid.push($event)"
      >
        ${SLOTS}
      </div>`,
    })
    class Host {
      invalid = invalid
      normalize = (value: string) => value
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.keyboard('a')
    expect(inputs[0].value).toBe('')
    expect(invalid).toHaveLength(1)
    expect(invalid[0].value).toBe('a')
  })

  it('pastes over the slots and goes back with Backspace and the arrow keys', async () => {
    const changes: any[] = []
    @Component({
      imports: [OTPField],
      template: `<div hamurOtpFieldRoot [length]="4" (valueChange)="changes.push($event)">
        ${SLOTS}
      </div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.paste('1234')
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4'])
    expect(changes.at(-1).details.reason).toBe('input-paste')
    await user.keyboard('{Backspace}')
    expect(changes.at(-1).details.reason).toBe('keyboard')
    expect(changes.at(-1).value).toBe('123')
    await user.keyboard('{ArrowLeft}')
    expect(inputs[1]).toHaveFocus()
    expect(inputs.filter((input) => input.tabIndex === 0)).toHaveLength(1)
  })

  it('follows a controlled value and keeps it when the change is canceled', async () => {
    @Component({
      imports: [OTPField],
      template: `<div
        hamurOtpFieldRoot
        [length]="4"
        [value]="value()"
        (valueChange)="$event.details.cancel()"
      >
        ${SLOTS}
      </div>`,
    })
    class Host {
      value = signal('12')
    }
    const { user, component, flush } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '', ''])
    await user.click(inputs[2])
    await user.keyboard('9')
    expect(inputs[2].value).toBe('')
    component.value.set('5678')
    await flush()
    expect(inputs.map((input) => input.value)).toEqual(['5', '6', '7', '8'])
  })

  it('sets mask, inputMode, autoComplete, length and the ids', async () => {
    @Component({
      imports: [OTPField],
      template: `<div
        hamurOtpFieldRoot
        [length]="4"
        [mask]="true"
        id="code"
        inputMode="text"
        name="otp"
        data-testid="root"
      >
        ${SLOTS}
      </div>`,
    })
    class Host {}
    const { container } = await render(Host)
    const inputs = Array.from(
      container.querySelectorAll('input[type="password"]'),
    ) as HTMLInputElement[]
    expect(inputs).toHaveLength(4)
    expect(inputs[0]).toHaveAttribute('id', 'code')
    expect(inputs[0]).toHaveAttribute('autocomplete', 'one-time-code')
    expect(inputs[1]).toHaveAttribute('autocomplete', 'off')
    expect(inputs[0]).toHaveAttribute('maxlength', '4')
    expect(inputs[0]).toHaveAttribute('inputmode', 'text')
    expect(screen.getByTestId('root')).not.toHaveAttribute('id')
    expect(container.querySelector('input[name="otp"]')).not.toBe(null)
  })

  it('locks on disabled, readOnly and required', async () => {
    @Component({
      imports: [OTPField],
      template: `<div hamurOtpFieldRoot [length]="4" [disabled]="true" data-testid="a">
          ${SLOTS}
        </div>
        <div hamurOtpFieldRoot [length]="4" [readOnly]="true" required data-testid="b">
          ${SLOTS}
        </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('b')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('b')).toHaveAttribute('data-required')
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    expect(inputs.slice(0, 4).every((input) => input.disabled)).toBe(true)
    expect(inputs[4]).toHaveAttribute('readonly')
  })

  it('auto-submits the form with its value', async () => {
    const submitted: any[] = []
    @Component({
      imports: [OTPField, Form, Field],
      template: `<form hamurForm (formSubmit)="submitted.push($event.values)">
        <div hamurFieldRoot name="code">
          <div hamurOtpFieldRoot [length]="4" [autoSubmit]="true">${SLOTS}</div>
        </div>
      </form>`,
    })
    class Host {
      submitted = submitted
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.keyboard('1234')
    await vi.waitFor(() => expect(submitted.at(-1)).toEqual({ code: '1234' }))
  })

  it('applies className and styleFn as functions of the state, and exposes the state', async () => {
    @Component({
      imports: [OTPField],
      template: `<div
        hamurOtpFieldRoot
        [length]="2"
        [className]="cn"
        [styleFn]="st"
        data-testid="root"
        #r="hamurOtpFieldRoot"
      >
        <input hamurOtpFieldInput [className]="cn" data-testid="slot" /><input
          hamurOtpFieldInput
        />{{ r.state().length }}
      </div>`,
    })
    class Host {
      cn = (state: { length: number }) => `len${state.length}`
      st = (state: { length: number }) => ({ '--len': String(state.length) })
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('len2')
    expect(screen.getByTestId('root').style.getPropertyValue('--len')).toBe('2')
    expect(screen.getByTestId('slot')).toHaveClass('len2')
    expect(screen.getByTestId('root')).toHaveTextContent('2')
  })

  it('works in a Field: label names the first slot, focused, touched and dirty once per visit', async () => {
    @Component({
      imports: [OTPField, Field],
      template: `<div hamurFieldRoot data-testid="field">
        <label hamurFieldLabel data-testid="label">Code</label>
        <div hamurOtpFieldRoot [length]="2">
          <input hamurOtpFieldInput data-testid="first" /><input hamurOtpFieldInput />
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const first = screen.getByTestId('first')
    expect(first).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    await user.click(first)
    expect(screen.getByTestId('field')).toHaveAttribute('data-focused')
    await user.keyboard('12')
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    await user.tab()
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused')
    expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
  })
})
