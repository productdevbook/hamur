import { Component, signal } from '@angular/core'
import type { InputValue } from '@hamur/ui-core/input'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Input } from '../src/input'
import { flush, render, screen } from './helpers'

describe('Input idioms', () => {
  it('is uncontrolled with defaultValue, keeps its own value and emits valueChange with details', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Input],
      template: `<input
        hamurInput
        defaultValue="a"
        data-testid="i"
        (valueChange)="onChange($event.value, $event.details)"
      />`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('i') as HTMLInputElement
    expect(input.value).toBe('a')
    await user.type(input, 'bc')
    expect(input.value).toBe('abc')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange.mock.lastCall![0]).toBe('abc')
    expect(onChange.mock.lastCall![1]).toMatchObject({ reason: 'none' })
    expect(onChange.mock.lastCall![1].event.type).toBe('input')
  })

  it('follows a controlled value and puts back one the parent did not take', async () => {
    const accept = signal(true)
    const value = signal<InputValue>('x')
    @Component({
      imports: [Input],
      template: `<input
        hamurInput
        [value]="value()"
        data-testid="i"
        (valueChange)="accept() && value.set($event.value)"
      />`,
    })
    class Host {
      value = value
      accept = accept
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('i') as HTMLInputElement
    await user.type(input, 'y')
    expect(input.value).toBe('xy')
    expect(value()).toBe('xy')
    accept.set(false)
    await user.type(input, 'z')
    expect(value()).toBe('xy')
    expect(input.value).toBe('xy')
    value.set('other')
    await flush()
    expect(input.value).toBe('other')
  })

  it('takes a number value, and a changing defaultValue does not overwrite typed text', async () => {
    const value = signal<number>(5)
    const initial = signal('')
    @Component({
      imports: [Input],
      template: `<input hamurInput [value]="value()" data-testid="n" />
        <input hamurInput [defaultValue]="initial()" data-testid="d" />`,
    })
    class Host {
      value = value
      initial = initial
    }
    const { user } = await render(Host)
    expect((screen.getByTestId('n') as HTMLInputElement).value).toBe('5')
    const input = screen.getByTestId('d') as HTMLInputElement
    initial.set('next')
    await flush()
    expect(input.value).toBe('next')
    await user.clear(input)
    await user.type(input, 'typed')
    initial.set('other')
    await flush()
    expect(input.value).toBe('typed')
  })

  it('calls the template listeners and keeps native attributes and the author ids', async () => {
    const order: string[] = []
    @Component({
      imports: [Input],
      template: `<input
        hamurInput
        data-testid="i"
        type="email"
        placeholder="Email"
        required
        readonly
        maxlength="4"
        autocomplete="email"
        aria-label="Email"
        id="own"
        name="email"
        (focus)="order.push('focus')"
        (keydown)="order.push('keydown')"
        (input)="order.push('input')"
        (valueChange)="order.push('valueChange')"
        (blur)="order.push('blur')"
      />`,
    })
    class Host {
      order = order
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('i') as HTMLInputElement
    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('Email')
    expect(input.required).toBe(true)
    expect(input.readOnly).toBe(true)
    expect(input.maxLength).toBe(4)
    expect(input.getAttribute('autocomplete')).toBe('email')
    expect(input.getAttribute('aria-label')).toBe('Email')
    expect(input.id).toBe('own')
    expect(input.name).toBe('email')
    input.readOnly = false
    await user.type(input, 'a')
    await user.tab()
    expect(order).toEqual(['focus', 'keydown', 'input', 'valueChange', 'keydown', 'blur'])
  })

  it('renders className and styleFn as functions of the state, on any host element', async () => {
    @Component({
      imports: [Input],
      template: `<textarea
        hamurInput
        disabled
        data-testid="a"
        class="own"
        [className]="cls"
        [styleFn]="style"
      ></textarea>`,
    })
    class Host {
      cls = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
      style = (state: { disabled: boolean }) => ({ opacity: state.disabled ? 0.5 : 1 })
    }
    await render(Host)
    const area = screen.getByTestId('a') as HTMLTextAreaElement
    expect(area).toHaveClass('own', 'off')
    expect(area.style.opacity).toBe('0.5')
    expect(area).toHaveAttribute('data-disabled')
  })

  it('exposes its state through exportAs', async () => {
    @Component({
      imports: [Input],
      template: `<input hamurInput #input="hamurInput" data-testid="i" /><span data-testid="s">{{
          input.state().filled
        }}</span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('s')).toHaveTextContent('false')
  })

  it('is labelled and described by its Field, beside the author ids and aria-label', async () => {
    @Component({
      imports: [Field, Input],
      template: `<div hamurFieldRoot>
        <label hamurFieldLabel data-testid="label">Name</label>
        <input hamurInput data-testid="i" aria-describedby="own" />
        <input hamurInput data-testid="j" aria-label="Full name" />
        <p hamurFieldDescription data-testid="description">Help</p>
      </div>`,
    })
    class Host {}
    await render(Host)
    const input = screen.getByTestId('i')
    const label = screen.getByTestId('label')
    expect(label).toHaveAttribute('for', input.id)
    expect(input).toHaveAttribute('aria-labelledby', label.id)
    expect(new Set(input.getAttribute('aria-describedby')!.split(' '))).toEqual(
      new Set(['own', screen.getByTestId('description').id]),
    )
    const named = screen.getByTestId('j')
    expect(named).toHaveAttribute('aria-label', 'Full name')
    expect(named).toHaveAttribute('aria-labelledby', label.id)
  })

  it('writes the Field state as data attributes and validates on blur', async () => {
    @Component({
      imports: [Field, Input],
      template: `<div hamurFieldRoot validationMode="onBlur">
        <input hamurInput required data-testid="i" />
        <div hamurFieldError match="valueMissing" data-testid="error">Required</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const input = screen.getByTestId('i') as HTMLInputElement
    expect(input).not.toHaveAttribute('data-filled')
    await user.click(input)
    expect(input).toHaveAttribute('data-focused')
    await user.type(input, 'a')
    expect(input).toHaveAttribute('data-dirty')
    expect(input).toHaveAttribute('data-filled')
    await user.clear(input)
    await user.tab()
    expect(input).toHaveAttribute('data-touched')
    expect(input).not.toHaveAttribute('data-focused')
    expect(input).toHaveAttribute('data-invalid')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('error')).toBeInTheDocument()
    await user.type(input, 'b')
    await user.tab()
    expect(input).toHaveAttribute('data-valid')
    expect(screen.queryByTestId('error')).toBe(null)
  })

  it('takes name and disabled from its Field and submits its value', async () => {
    const onSubmit = vi.fn()
    const disabled = signal(false)
    @Component({
      imports: [Form, Field, Input],
      template: `<form hamurForm (formSubmit)="onSubmit($event.values)">
        <div hamurFieldRoot name="city" [disabled]="disabled()">
          <input hamurInput name="own" defaultValue="Rome" data-testid="i" />
        </div>
        <button type="submit">Send</button>
      </form>`,
    })
    class Host {
      onSubmit = onSubmit
      disabled = disabled
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('i') as HTMLInputElement
    expect(input.name).toBe('city')
    await user.clear(input)
    await user.type(input, 'Oslo')
    await user.click(screen.getByText('Send'))
    expect(onSubmit).toHaveBeenLastCalledWith({ city: 'Oslo' })
    disabled.set(true)
    await flush()
    expect(input).toBeDisabled()
    expect(input).toHaveAttribute('data-disabled')
  })

  it('validates on Enter', async () => {
    const validate = vi.fn((_value: unknown) => null)
    @Component({
      imports: [Field, Input],
      template: `<div hamurFieldRoot validationMode="onBlur" [validate]="validate">
        <input hamurInput data-testid="i" />
      </div>`,
    })
    class Host {
      validate = validate
    }
    const { user } = await render(Host)
    await user.type(screen.getByTestId('i'), 'v{Enter}')
    expect(validate.mock.lastCall![0]).toBe('v')
  })

  it('focuses an input rendered later when autoFocus is set', async () => {
    const shown = signal(false)
    @Component({
      imports: [Input],
      template: `@if (shown()) {
        <input hamurInput [autoFocus]="true" data-testid="i" />
      }`,
    })
    class Host {
      shown = shown
    }
    await render(Host)
    shown.set(true)
    await flush()
    expect(document.activeElement).toBe(screen.getByTestId('i'))
  })
})
