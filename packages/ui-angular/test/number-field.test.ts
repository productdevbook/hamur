import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { NumberField } from '../src/number-field'
import { fireEvent, render, screen, waitFor, preventBaseUIHandler } from './helpers'

describe('NumberField smoke', () => {
  it('renders the parts with upstream attributes and steps with the buttons', async () => {
    const onChange = vi.fn()
    const onCommitted = vi.fn()
    @Component({
      imports: [NumberField],
      template: `
        <div
          hamurNumberFieldRoot
          data-testid="root"
          [defaultValue]="5"
          name="amount"
          (valueChange)="onChange($event.value, $event.details)"
          (valueCommitted)="onCommitted($event.value, $event.details)"
        >
          <div hamurNumberFieldGroup data-testid="group">
            <button hamurNumberFieldDecrement data-testid="decrement">-</button>
            <input hamurNumberFieldInput data-testid="input" />
            <button hamurNumberFieldIncrement data-testid="increment">+</button>
          </div>
        </div>
      `,
    })
    class Host {
      onChange = onChange
      onCommitted = onCommitted
    }
    const { user, container } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'group')
    expect(input).toHaveAttribute('aria-roledescription', 'Number field')
    expect(input).toHaveValue('5')
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-label', 'Increase')
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-controls', input.id)
    expect(screen.getByTestId('decrement')).toHaveAttribute('aria-label', 'Decrease')
    expect(screen.getByTestId('increment')).toHaveAttribute('tabindex', '-1')

    const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('name', 'amount')
    expect(hidden.value).toBe('5')

    await user.click(screen.getByTestId('increment'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(6)
    expect(onChange.mock.calls[0][1].reason).toBe('increment-press')
    expect(onChange.mock.calls[0][1].direction).toBe(1)
    expect(onCommitted).toHaveBeenCalledTimes(1)
    expect(onCommitted.mock.calls[0][0]).toBe(6)
    expect(input).toHaveValue('6')
    expect(hidden.value).toBe('6')

    await user.click(screen.getByTestId('decrement'))
    expect(input).toHaveValue('5')
  })

  it('types, clamps on blur and reports reasons', async () => {
    const onChange = vi.fn()
    const onCommitted = vi.fn()
    @Component({
      imports: [NumberField],
      template: `
        <div
          hamurNumberFieldRoot
          [min]="0"
          [max]="10"
          (valueChange)="onChange($event.value, $event.details.reason)"
          (valueCommitted)="onCommitted($event.value, $event.details.reason)"
        >
          <input hamurNumberFieldInput data-testid="input" />
        </div>
      `,
    })
    class Host {
      onChange = onChange
      onCommitted = onCommitted
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.click(input)
    await user.keyboard('12')
    expect(onChange.mock.calls).toEqual([
      [1, 'input-change'],
      [10, 'input-change'],
    ])
    await user.tab()
    expect(onCommitted).toHaveBeenCalledWith(10, 'input-blur')
    expect(input).toHaveValue('10')
  })

  it('steps with the arrow keys and ignores letters', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [NumberField],
      template: `
        <div hamurNumberFieldRoot [defaultValue]="1" (valueChange)="onChange($event.value)">
          <input hamurNumberFieldInput data-testid="input" />
        </div>
      `,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.click(input)
    await user.keyboard('{ArrowUp}')
    expect(input).toHaveValue('2')
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(input).toHaveValue('12')
    await user.keyboard('a')
    expect(input).toHaveValue('12')
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([2, 12])
  })

  it('follows a controlled value and keeps it when the change is canceled', async () => {
    @Component({
      imports: [NumberField],
      template: `
        <div hamurNumberFieldRoot [value]="value()!" (valueChange)="$event.details.cancel()">
          <input hamurNumberFieldInput data-testid="input" />
          <button hamurNumberFieldIncrement data-testid="increment"></button>
        </div>
      `,
    })
    class Host {
      value = signal<number | null>(3)
    }
    const { user, component, flush } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveValue('3')
    await user.click(screen.getByTestId('increment'))
    expect(input).toHaveValue('3')
    component.value.set(8)
    await flush()
    expect(input).toHaveValue('8')
  })

  it('applies className, styleFn and data attributes from the state', async () => {
    @Component({
      imports: [NumberField],
      template: `
        <div
          hamurNumberFieldRoot
          data-testid="root"
          disabled
          [className]="className"
          [styleFn]="styleFn"
        >
          <input hamurNumberFieldInput data-testid="input" />
        </div>
      `,
    })
    class Host {
      className = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
      styleFn = () => ({ color: 'red' })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('off')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('input')).toBeDisabled()
  })

  it('lets a template listener call preventBaseUIHandler on the input', async () => {
    @Component({
      imports: [NumberField],
      template: `
        <div hamurNumberFieldRoot [defaultValue]="1">
          <input hamurNumberFieldInput data-testid="input" (keydown)="prevent($event)" />
        </div>
      `,
    })
    class Host {
      prevent = preventBaseUIHandler
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.click(input)
    await user.keyboard('{ArrowUp}')
    expect(input).toHaveValue('1')
  })

  it('shows the scrub cursor in the body while scrubbing', async () => {
    const original = Element.prototype.requestPointerLock
    Element.prototype.requestPointerLock = vi.fn().mockResolvedValue(undefined)
    try {
      @Component({
        imports: [NumberField],
        template: `
          <div hamurNumberFieldRoot [defaultValue]="0" data-testid="root">
            <input hamurNumberFieldInput />
            <span hamurNumberFieldScrubArea data-testid="area">
              <span hamurNumberFieldScrubAreaCursor data-testid="cursor"></span>
            </span>
          </div>
        `,
      })
      class Host {}
      const { user } = await render(Host)
      expect(screen.queryByTestId('cursor')).toBe(null)
      expect(screen.getByTestId('area')).toHaveAttribute('role', 'presentation')
      await user.pointer({ target: screen.getByTestId('area'), keys: '[MouseLeft>]' })
      await waitFor(() => expect(screen.queryByTestId('cursor')).not.toBe(null))
      expect(screen.getByTestId('cursor').parentElement).toBe(document.body)
      expect(screen.getByTestId('cursor')).toHaveAttribute('role', 'presentation')
      expect(screen.getByTestId('root')).toHaveAttribute('data-scrubbing')
      await user.pointer({ target: screen.getByTestId('area'), keys: '[/MouseLeft]' })
      await fireEvent.pointerUp(window)
      await waitFor(() => expect(screen.queryByTestId('cursor')).toBe(null))
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-scrubbing')
    } finally {
      Element.prototype.requestPointerLock = original
    }
  })

  it('throws a descriptive error outside the root and outside the scrub area', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      @Component({
        imports: [NumberField],
        template: `<input hamurNumberFieldInput />`,
      })
      class NoRoot {}
      await expect(render(NoRoot)).rejects.toThrow(
        'Base UI: NumberFieldRootContext is missing. NumberField parts must be placed within <NumberField.Root>.',
      )

      @Component({
        imports: [NumberField],
        template: `<div hamurNumberFieldRoot><span hamurNumberFieldScrubAreaCursor></span></div>`,
      })
      class NoScrubArea {}
      await expect(render(NoScrubArea)).rejects.toThrow(
        'Base UI: NumberFieldScrubAreaContext is missing. NumberFieldScrubArea parts must be placed within <NumberField.ScrubArea>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })
})
