import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { NumberField } from '../src/number-field'
import { render, screen } from './helpers'

describe('NumberField idioms', () => {
  it('steps with the arrow keys, Shift and Alt, reporting the reason and direction', async () => {
    const changes: any[] = []
    @Component({
      imports: [NumberField],
      template: `<div
        hamurNumberFieldRoot
        [defaultValue]="5"
        [step]="1"
        [largeStep]="10"
        [smallStep]="0.1"
        (valueChange)="changes.push($event)"
      >
        <input hamurNumberFieldInput data-testid="input" />
      </div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.click(input)
    await user.keyboard('{ArrowUp}')
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(changes.map((change) => change.value)).toEqual([6, 16, 15.9])
    expect(changes[0].details.reason).toBe('keyboard')
    expect(changes[0].details.direction).toBe(1)
    expect(changes[2].details.direction).toBe(-1)
  })

  it('keeps typed text until blur, then formats, clamps and commits', async () => {
    const committed: any[] = []
    @Component({
      imports: [NumberField],
      template: `<div
        hamurNumberFieldRoot
        [min]="0"
        [max]="10"
        (valueCommitted)="committed.push($event)"
      >
        <input hamurNumberFieldInput data-testid="input" />
      </div>`,
    })
    class Host {
      committed = committed
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    await user.click(input)
    await user.keyboard('42')
    expect(input.value).toBe('42')
    await user.tab()
    expect(input.value).toBe('10')
    expect(committed.at(-1).value).toBe(10)
    expect(committed.at(-1).details.reason).toBe('input-blur')
  })

  it('formats with format and locale', async () => {
    @Component({
      imports: [NumberField],
      template: `<div hamurNumberFieldRoot [defaultValue]="1234.5" locale="de-DE" [format]="fmt">
        <input hamurNumberFieldInput data-testid="input" />
      </div>`,
    })
    class Host {
      fmt: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR' }
    }
    await render(Host)
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe(
      new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(1234.5),
    )
  })

  it('follows a controlled value and keeps it when the change is canceled', async () => {
    @Component({
      imports: [NumberField],
      template: `<div
        hamurNumberFieldRoot
        [value]="value()!"
        (valueChange)="$event.details.cancel()"
      >
        <button hamurNumberFieldIncrement data-testid="inc">+</button>
        <input hamurNumberFieldInput data-testid="input" />
      </div>`,
    })
    class Host {
      value = signal<number | null>(3)
    }
    const { user, component, flush } = await render(Host)
    await user.click(screen.getByTestId('inc'))
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('3')
    component.value.set(8)
    await flush()
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('8')
  })

  it('disables the steppers at the boundary and on disabled, read-only and required', async () => {
    @Component({
      imports: [NumberField],
      template: `<div
          hamurNumberFieldRoot
          [defaultValue]="10"
          [max]="10"
          required
          data-testid="root"
        >
          <button hamurNumberFieldIncrement data-testid="inc">+</button>
          <input hamurNumberFieldInput data-testid="input" />
        </div>
        <div hamurNumberFieldRoot [disabled]="true" [readOnly]="true" data-testid="locked">
          <input hamurNumberFieldInput data-testid="locked-input" />
        </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('inc')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('root')).toHaveAttribute('data-required')
    expect(screen.getByTestId('locked')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('locked')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('locked-input')).toBeDisabled()
  })

  it('exposes the hidden input, inputRef and a native submit value', async () => {
    const refs: (HTMLInputElement | null)[] = []
    @Component({
      imports: [NumberField],
      template: `<form data-testid="form">
        <div hamurNumberFieldRoot [defaultValue]="7" name="n" [inputRef]="ref">
          <input hamurNumberFieldInput />
        </div>
      </form>`,
    })
    class Host {
      ref = (input: HTMLInputElement | null) => refs.push(input)
    }
    await render(Host)
    expect(refs.at(-1)).toBeInstanceOf(HTMLInputElement)
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('n')).toBe('7')
  })

  it('applies className and styleFn as functions of the state, and exposes the state', async () => {
    @Component({
      imports: [NumberField],
      template: `<div
        hamurNumberFieldRoot
        [defaultValue]="1"
        [className]="cn"
        [styleFn]="st"
        data-testid="root"
        #r="hamurNumberFieldRoot"
      >
        <input hamurNumberFieldInput [className]="cn" data-testid="input" />{{ r.state().value }}
      </div>`,
    })
    class Host {
      cn = (state: { value: number | null }) => `v${state.value}`
      st = (state: { value: number | null }) => ({ '--v': String(state.value) })
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('v1')
    expect(screen.getByTestId('root').style.getPropertyValue('--v')).toBe('1')
    expect(screen.getByTestId('input')).toHaveClass('v1')
    expect(screen.getByTestId('root')).toHaveTextContent('1')
  })

  it('lets a template listener call preventBaseUIHandler on the input', async () => {
    const spy = vi.fn()
    @Component({
      imports: [NumberField],
      template: `<div hamurNumberFieldRoot [defaultValue]="5">
        <input
          hamurNumberFieldInput
          data-testid="input"
          (keydown)="$any($event).preventBaseUIHandler(); spy()"
        />
      </div>`,
    })
    class Host {
      spy = spy
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('input'))
    await user.keyboard('{ArrowUp}')
    expect(spy).toHaveBeenCalled()
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('5')
  })

  it('works in a Field and a Form: label, touched, filled, dirty and the submitted value', async () => {
    const submitted: any[] = []
    @Component({
      imports: [NumberField, Field, Form],
      template: `<form hamurForm (formSubmit)="submitted.push($event.values)">
        <div hamurFieldRoot name="qty" data-testid="field">
          <label hamurFieldLabel data-testid="label">Qty</label>
          <div hamurNumberFieldRoot><input hamurNumberFieldInput data-testid="input" /></div>
        </div>
        <button type="submit">Send</button>
      </form>`,
    })
    class Host {
      submitted = submitted
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    expect(screen.getByTestId('label')).toHaveAttribute('for', input.id)
    await user.click(input)
    expect(screen.getByTestId('field')).toHaveAttribute('data-focused')
    await user.keyboard('3')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    await user.tab()
    expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    await user.click(screen.getByText('Send'))
    expect(submitted.at(-1)).toEqual({ qty: 3 })
  })

  it('renders the scrub area without a cursor until it scrubs', async () => {
    @Component({
      imports: [NumberField],
      template: `<div hamurNumberFieldRoot [defaultValue]="0">
        <span hamurNumberFieldScrubArea data-testid="area"
          ><span hamurNumberFieldScrubAreaCursor data-testid="cursor"></span
        ></span>
        <input hamurNumberFieldInput />
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('area')).not.toHaveAttribute('data-scrubbing')
    expect(screen.queryByTestId('cursor')).toBe(null)
  })
})
