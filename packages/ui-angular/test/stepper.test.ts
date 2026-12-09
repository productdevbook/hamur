import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Stepper } from '../src/stepper'
import { flush, render, screen, waitFor } from './helpers'

describe('Stepper smoke', () => {
  it('moves, validates and announces from a template', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Stepper, Field],
      template: `<div hamurStepperRoot defaultValue="address" (valueChange)="onValueChange($event)">
        <ol hamurStepperList aria-label="Checkout">
          @for (step of steps; track step.value) {
            <li hamurStepperItem [value]="step.value" [attr.data-testid]="'item-' + step.value">
              <button hamurStepperTrigger>
                <span hamurStepperIndicator [attr.data-testid]="'indicator-' + step.value"></span>
                <span hamurStepperTitle>{{ step.title }}</span>
              </button>
              <div
                hamurStepperPanel
                [value]="step.value"
                [attr.data-testid]="'panel-' + step.value"
              >
                @if (step.value === 'address') {
                  <div hamurFieldRoot name="street">
                    <label hamurFieldLabel>Street</label>
                    <input hamurFieldControl required data-testid="street" />
                  </div>
                } @else {
                  <p>{{ step.title }} details</p>
                }
              </div>
            </li>
          }
        </ol>
        <button hamurStepperPrevious>Back</button>
        <button hamurStepperNext>Continue</button>
        <span hamurStepperValue data-testid="value"></span>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
      steps = [
        { value: 'address', title: 'Address' },
        { value: 'shipping', title: 'Shipping' },
        { value: 'payment', title: 'Payment' },
      ]
    }
    const { user } = await render(Host)
    const root = screen.getByRole('list', { name: 'Checkout' }).parentElement!
    expect(root.nextElementSibling).toHaveAttribute('role', 'status')
    expect(screen.getByTestId('indicator-shipping').textContent).toBe('2')
    expect(screen.getByTestId('value').textContent).toBe('Step 1 of 3')
    expect(screen.getByRole('button', { name: 'Address' })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('button', { name: 'Payment' })).toHaveAttribute('aria-disabled', 'true')

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('street')).toHaveFocus()
    expect(screen.getByTestId('item-address')).toHaveAttribute('data-invalid')
    expect(screen.getByRole('button', { name: 'Address, error' })).toBe(
      screen.getByTestId('item-address').querySelector('button'),
    )

    await user.type(screen.getByTestId('street'), 'Main Street')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('shipping')
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('next-press')
    expect(screen.getByTestId('item-shipping')).toHaveAttribute('data-current')
    expect(screen.getByRole('button', { name: 'Address, completed' })).not.toBe(null)
    expect(screen.getByTestId('value').textContent).toBe('Step 2 of 3')
    await waitFor(() => {
      expect(screen.getByTestId('panel-shipping')).toHaveFocus()
    })
    expect(root.nextElementSibling!.textContent).toContain('Step 2 of 3: Shipping')
  })

  it('renders a tablist with one tab stop in pattern="tabs"', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot pattern="tabs" defaultValue="b">
        <ol hamurStepperList aria-label="Steps">
          <li hamurStepperItem value="a"><button hamurStepperTrigger>A</button></li>
          <li hamurStepperItem value="b"><button hamurStepperTrigger>B</button></li>
          <li hamurStepperItem value="c"><button hamurStepperTrigger>C</button></li>
        </ol>
        <div hamurStepperPanel value="a">Panel A</div>
        <div hamurStepperPanel value="b">Panel B</div>
        <div hamurStepperPanel value="c">Panel C</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByRole('tablist', { name: 'Steps' })).not.toBe(null)
    const b = screen.getByRole('tab', { name: 'B' })
    expect(b).toHaveAttribute('aria-selected', 'true')
    expect(b).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel B')

    await user.tab()
    expect(b).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'A' })).toHaveFocus()
    await user.keyboard('{Enter}')
    await flush()
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel A')
  })
})
