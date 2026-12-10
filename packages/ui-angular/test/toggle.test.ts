import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import { flush, render, screen } from './helpers'

describe('Toggle smoke', () => {
  it('toggles uncontrolled, emits pressedChange and sets data-pressed', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Toggle],
      template: `<button
        hamurToggle
        data-testid="t"
        (pressedChange)="onChange($event.pressed, $event.details)"
      >
        Bold
      </button>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('t')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).not.toHaveAttribute('data-pressed')
    expect(button).not.toHaveAttribute('basetoggle')
    await user.click(button)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(true)
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveAttribute('data-pressed')
    await user.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'false')
  })

  it('canceling keeps the state; controlled follows the input', async () => {
    const pressed = signal(false)
    @Component({
      imports: [Toggle],
      template: `<button
        hamurToggle
        [pressed]="pressed()"
        data-testid="t"
        (pressedChange)="$event.details.cancel()"
      ></button>`,
    })
    class Host {
      pressed = pressed
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('t')
    await user.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'false')
    pressed.set(true)
    await flush()
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveAttribute('data-pressed')
  })

  it('disabled: native, data-disabled, no change', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Toggle],
      template: `<button
        hamurToggle
        disabled
        data-testid="t"
        (pressedChange)="onChange()"
      ></button>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('t')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-disabled')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await user.click(button)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('a non-native element gets role button and toggles from the keyboard', async () => {
    @Component({
      imports: [Toggle],
      template: `<span hamurToggle [nativeButton]="false" defaultPressed data-testid="t">x</span>`,
    })
    class Host {
      readonly name = 'span'
    }
    const { user } = await render(Host)
    const el = screen.getByTestId('t')
    expect(el).toHaveAttribute('role', 'button')
    expect(el).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('[Tab]')
    await user.keyboard('[Enter]')
    expect(el).toHaveAttribute('aria-pressed', 'false')
  })

  it('toggles from the current value when clicks arrive before the next change detection', async () => {
    const values: boolean[] = []
    @Component({
      imports: [Toggle],
      template: `<button hamurToggle data-testid="t" (pressedChange)="values.push($event.pressed)">
        x
      </button>`,
    })
    class Host {
      values = values
    }
    await render(Host)
    const button = screen.getByTestId('t')
    // Dispatched synchronously: the host props are only written at a change detection pass.
    button.click()
    button.click()
    button.click()
    expect(values).toEqual([true, false, true])
    await flush()
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })
})
