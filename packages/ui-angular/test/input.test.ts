import { Component, signal } from '@angular/core'
import type { InputValue } from '@hamur/ui-core/input'
import { describe, expect, it, vi } from 'vitest'
import { FieldRoot } from '../src/field'
import { Input } from '../src/input'
import { flush, render, screen } from './helpers'

describe('Input smoke', () => {
  it('renders a plain input, emits valueChange and drops its selector attribute', async () => {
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
    expect(input).not.toHaveAttribute('baseinput')
    expect(input.value).toBe('a')
    await user.type(input, 'b')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe('ab')
    expect(input.value).toBe('ab')
  })

  it('is controlled by value and follows it', async () => {
    const value = signal<InputValue>('one')
    @Component({
      imports: [Input],
      template: `<input
        hamurInput
        [value]="value()"
        data-testid="i"
        (valueChange)="value.set($event.value)"
      />`,
    })
    class Host {
      value = value
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('i') as HTMLInputElement
    expect(input.value).toBe('one')
    await user.type(input, '!')
    expect(value()).toBe('one!')
    value.set('two')
    await flush()
    expect(input.value).toBe('two')
  })

  it('works with Field: state attributes, name and disabled', async () => {
    @Component({
      imports: [FieldRoot, Input],
      template: `<div hamurFieldRoot name="email" disabled>
        <input hamurInput data-testid="i" />
      </div>`,
    })
    class Host {
      readonly name = 'field'
    }
    await render(Host)
    const input = screen.getByTestId('i')
    expect(input).toBeDisabled()
    expect(input).toHaveAttribute('name', 'email')
    expect(input).toHaveAttribute('data-disabled')
  })
})
