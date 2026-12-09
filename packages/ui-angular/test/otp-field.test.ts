import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { OTPField } from '../src/otp-field'
import { fireEvent, render, screen, preventBaseUIHandler } from './helpers'

const SLOTS = `
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
  <input hamurOtpFieldInput />
`

describe('OTPField smoke', () => {
  it('renders the parts with upstream attributes and types through the slots', async () => {
    const onChange = vi.fn()
    const onComplete = vi.fn()
    @Component({
      imports: [OTPField],
      template: `
        <div
          hamurOtpFieldRoot
          data-testid="root"
          id="code"
          name="otp"
          [length]="4"
          (valueChange)="onChange($event.value, $event.details.reason)"
          (valueComplete)="onComplete($event.value, $event.details.reason)"
        >
          ${SLOTS}
        </div>
      `,
    })
    class Host {
      onChange = onChange
      onComplete = onComplete
    }
    const { user, container } = await render(Host)
    const root = screen.getByTestId('root')
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    expect(root).toHaveAttribute('role', 'group')
    expect(inputs.map((input) => input.id)).toEqual(['code', 'code-2', 'code-3', 'code-4'])
    expect(inputs[0]).toHaveAttribute('autocomplete', 'one-time-code')
    expect(inputs[1]).toHaveAttribute('autocomplete', 'off')
    expect(inputs[0]).toHaveAttribute('maxlength', '4')
    expect(inputs.map((input) => input.tabIndex)).toEqual([0, -1, -1, -1])
    const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
    expect(hidden).toHaveAttribute('name', 'otp')
    expect(hidden).toHaveAttribute('pattern', '\\d{4}')

    await user.click(inputs[0])
    await user.keyboard('123')
    expect(onChange.mock.calls).toEqual([
      ['1', 'input-change'],
      ['12', 'input-change'],
      ['123', 'input-change'],
    ])
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', ''])
    expect(inputs[3]).toHaveFocus()
    expect(inputs[0]).toHaveAttribute('data-filled')
    expect(inputs[3]).not.toHaveAttribute('data-filled')
    expect(hidden.value).toBe('123')

    await user.keyboard('4')
    expect(onComplete).toHaveBeenCalledWith('1234', 'input-change')
    expect(root).toHaveAttribute('data-complete')

    await user.keyboard('{Backspace}')
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', ''])
  })

  it('rejects invalid characters and reports them', async () => {
    const onInvalid = vi.fn()
    @Component({
      imports: [OTPField],
      template: `
        <div
          hamurOtpFieldRoot
          [length]="4"
          (valueInvalid)="onInvalid($event.value, $event.details.reason)"
        >
          ${SLOTS}
        </div>
      `,
    })
    class Host {
      onInvalid = onInvalid
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.keyboard('a')
    expect(onInvalid).toHaveBeenCalledWith('a', 'input-change')
    expect(inputs[0].value).toBe('')
  })

  it('pastes a value over the slots', async () => {
    const onComplete = vi.fn()
    @Component({
      imports: [OTPField],
      template: `
        <div
          hamurOtpFieldRoot
          [length]="4"
          (valueComplete)="onComplete($event.value, $event.details.reason)"
        >
          ${SLOTS}
        </div>
      `,
    })
    class Host {
      onComplete = onComplete
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.paste('9876')
    expect(inputs.map((input) => input.value)).toEqual(['9', '8', '7', '6'])
    expect(onComplete).toHaveBeenCalledWith('9876', 'input-paste')
  })

  it('moves focus to the next slot before the next key of the same task arrives', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [OTPField],
      template: `
        <div hamurOtpFieldRoot [length]="4" (valueChange)="onChange($event.value)">${SLOTS}</div>
      `,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    // Three keys with no change detection pass between them.
    for (const digit of ['1', '2', '3']) {
      const active = document.activeElement as HTMLInputElement
      active.value = digit
      active.dispatchEvent(
        new InputEvent('input', { bubbles: true, data: digit, inputType: 'insertText' }),
      )
    }
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(['1', '12', '123'])
  })

  it('replaces the slot text with the next key after Backspace in a controlled field', async () => {
    @Component({
      imports: [OTPField],
      template: `
        <div
          hamurOtpFieldRoot
          [length]="4"
          [value]="value()"
          (valueChange)="value.set($event.value)"
        >
          ${SLOTS}
        </div>
      `,
    })
    class Host {
      value = signal('12')
    }
    const { user, component } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await user.keyboard('{Backspace}')
    expect(component.value()).toBe('2')
    await user.keyboard('7')
    expect(component.value()).toBe('7')
  })

  it('follows a controlled value and keeps it when the change is canceled', async () => {
    @Component({
      imports: [OTPField],
      template: `
        <div
          hamurOtpFieldRoot
          [length]="4"
          [value]="value()"
          (valueChange)="$event.details.cancel()"
        >
          ${SLOTS}
        </div>
      `,
    })
    class Host {
      value = signal('12')
    }
    const { user, component, flush } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '', ''])
    await user.click(inputs[2])
    await user.keyboard('5')
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '', ''])
    component.value.set('3456')
    await flush()
    expect(inputs.map((input) => input.value)).toEqual(['3', '4', '5', '6'])
  })

  it('labels every slot from a Field label and masks the slots', async () => {
    @Component({
      imports: [OTPField, Field],
      template: `
        <div hamurFieldRoot>
          <label hamurFieldLabel data-testid="label">Code</label>
          <div hamurOtpFieldRoot [length]="4" mask>
            ${SLOTS}
            <div hamurSeparator data-testid="separator"></div>
          </div>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    const label = screen.getByTestId('label')
    const slots = document.querySelectorAll<HTMLInputElement>('input[type="password"]')
    expect(slots.length).toBe(4)
    slots.forEach((slot) => {
      expect(slot).toHaveAttribute('aria-labelledby', label.id)
    })
    expect(screen.getByTestId('separator')).toHaveAttribute('role', 'separator')
  })

  it('applies className, styleFn and data attributes from the state', async () => {
    @Component({
      imports: [OTPField],
      template: `
        <div
          hamurOtpFieldRoot
          data-testid="root"
          disabled
          [length]="4"
          [className]="className"
          [styleFn]="styleFn"
        >
          <input hamurOtpFieldInput data-testid="slot" />
        </div>
      `,
    })
    class Host {
      className = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
      styleFn = () => ({ color: 'red' })
    }
    const errorSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await render(Host)
      const root = screen.getByTestId('root')
      expect(root).toHaveClass('off')
      expect(root.style.color).toBe('red')
      expect(root).toHaveAttribute('data-disabled')
      expect(screen.getByTestId('slot')).toBeDisabled()
      expect(screen.getByTestId('slot')).toHaveAttribute('data-disabled')
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('lets a template listener call preventBaseUIHandler on a slot', async () => {
    @Component({
      imports: [OTPField],
      template: `
        <div hamurOtpFieldRoot [length]="4" [defaultValue]="'12'">
          <input hamurOtpFieldInput (keydown)="prevent($event)" />
          <input hamurOtpFieldInput />
          <input hamurOtpFieldInput />
          <input hamurOtpFieldInput />
        </div>
      `,
    })
    class Host {
      prevent = preventBaseUIHandler
    }
    const { user } = await render(Host)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    await user.click(inputs[0])
    await fireEvent.keyDown(inputs[0], { key: 'ArrowRight' })
    // The slot's own handler moves focus to the next slot; with the listener it does not.
    expect(inputs[0]).toHaveFocus()
  })

  it('throws a descriptive error outside the root', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      @Component({
        imports: [OTPField],
        template: `<input hamurOtpFieldInput />`,
      })
      class NoRoot {}
      await expect(render(NoRoot)).rejects.toThrow(
        'Base UI: OTPFieldRootContext is missing. OTPField parts must be placed within <OTPField.Root>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })
})
