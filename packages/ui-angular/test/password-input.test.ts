import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { PasswordInput } from '../src/password-input'
import { flush, render, screen } from './helpers'

describe('PasswordInput smoke', () => {
  it('switches the type on a press, emits visibleChange and keeps the Toggle’s name', async () => {
    const onVisibleChange = vi.fn()
    @Component({
      imports: [PasswordInput, Field],
      template: `<div hamurFieldRoot name="password">
        <label hamurFieldLabel>Password</label>
        <div hamurPasswordInputRoot data-testid="root" (visibleChange)="onVisibleChange($event)">
          <input hamurPasswordInputInput data-testid="input" type="text" />
          <button hamurPasswordInputToggle data-testid="toggle" type="submit">
            <span hamurPasswordInputIndicator data-testid="indicator"></span>
          </button>
        </div>
      </div>`,
    })
    class Host {
      onVisibleChange = onVisibleChange
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    const toggle = screen.getByTestId('toggle')

    expect(input).toHaveAttribute('type', 'password')
    expect(input).toHaveAttribute('autocomplete', 'current-password')
    expect(input).toHaveAttribute('autocapitalize', 'off')
    expect(input).toHaveAttribute('spellcheck', 'false')
    expect(input).not.toHaveAttribute('basepasswordinputinput')
    expect(screen.getAllByLabelText('Password')).toEqual([input])
    expect(toggle).toHaveAttribute('type', 'button')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).toHaveAttribute('aria-controls', input.id)
    expect(toggle).not.toHaveAttribute('tabindex')
    expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle)
    expect(screen.getByTestId('indicator')).toHaveAttribute('aria-hidden', 'true')

    await user.click(toggle)
    expect(onVisibleChange).toHaveBeenCalledTimes(1)
    expect(onVisibleChange.mock.calls[0][0].visible).toBe(true)
    expect(onVisibleChange.mock.calls[0][0].details.reason).toBe('trigger-press')
    expect(input).toHaveAttribute('type', 'text')
    expect(input).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle)
    for (const testId of ['root', 'input', 'toggle', 'indicator']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-visible')
    }
  })

  it('follows a controlled visible and disabled, and keeps the app’s attributes', async () => {
    @Component({
      imports: [PasswordInput],
      template: `<div hamurPasswordInputRoot [visible]="visible()" [disabled]="disabled()">
        <input
          hamurPasswordInputInput
          data-testid="input"
          id="new-password"
          autocomplete="new-password"
          spellcheck="true"
        />
        <button hamurPasswordInputToggle data-testid="toggle" aria-label="Reveal"></button>
      </div>`,
    })
    class Host {
      visible = signal(false)
      disabled = signal(false)
    }
    const { component, user } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    const toggle = screen.getByTestId('toggle')

    expect(input.id).toBe('new-password')
    expect(input).toHaveAttribute('autocomplete', 'new-password')
    expect(input).toHaveAttribute('spellcheck', 'true')
    expect(toggle).toHaveAttribute('aria-controls', 'new-password')
    expect(screen.getByRole('button', { name: 'Reveal' })).toBe(toggle)

    await user.click(toggle)
    expect(input).toHaveAttribute('type', 'password')

    component.visible.set(true)
    await flush()
    expect(input).toHaveAttribute('type', 'text')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    component.disabled.set(true)
    await flush()
    expect(input).toBeDisabled()
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('data-disabled')
  })
})
