import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import type { TogglePressedChangeEvent } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'
import { flush, render, screen } from './helpers'

describe('Toggle idioms', () => {
  it('uncontrolled: defaultPressed, pressedChange with { pressed, details }, cancel keeps the state', async () => {
    const onChange = vi.fn()
    const cancel = signal(false)
    @Component({
      imports: [Toggle],
      template: `<button
        hamurToggle
        [defaultPressed]="true"
        data-testid="t"
        (pressedChange)="
          onChange($event.pressed, $event.details); cancel() && $event.details.cancel()
        "
      ></button>`,
    })
    class Host {
      onChange = onChange
      cancel = cancel
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('t')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveAttribute('data-pressed')
    expect(button).toHaveAttribute('type', 'button')
    await user.click(button)
    expect(onChange.mock.calls[0][0]).toBe(false)
    expect(onChange.mock.calls[0][1].reason).toBe('none')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).not.toHaveAttribute('data-pressed')
    cancel.set(true)
    await user.click(button)
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(button).toHaveAttribute('aria-pressed', 'false')
  })

  it('controlled: [pressed] holds the state until the parent takes the change', async () => {
    const pressed = signal(false)
    @Component({
      imports: [Toggle],
      template: `<button hamurToggle [pressed]="pressed()" data-testid="t"></button>
        <button
          hamurToggle
          [pressed]="pressed()"
          (pressedChange)="pressed.set($event.pressed)"
          data-testid="u"
        ></button>`,
    })
    class Host {
      pressed = pressed
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('t'))
    expect(screen.getByTestId('t')).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByTestId('u'))
    expect(pressed()).toBe(true)
    expect(screen.getByTestId('t')).toHaveAttribute('aria-pressed', 'true')
  })

  it('pressedChange carries { pressed, details }', async () => {
    const seen: unknown[] = []
    @Component({
      imports: [Toggle],
      template: `<button hamurToggle data-testid="t" (pressedChange)="seen.push($event)"></button>`,
    })
    class Host {
      seen = seen
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('t'))
    expect(Object.keys(seen[0] as object).sort()).toEqual(['details', 'pressed'])
  })

  it('disabled: attribute, data attribute, no change, and the state through the reference', async () => {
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
      readonly toggle = viewChild.required(Toggle)
    }
    const { user, component } = await render(Host)
    const button = screen.getByTestId('t')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-disabled')
    await user.click(button)
    expect(onChange).not.toHaveBeenCalled()
    expect(component.toggle().state().disabled).toBe(true)
  })

  it('nativeButton=false: role, tabindex, Enter and Space', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Toggle],
      template: `<span
        hamurToggle
        [nativeButton]="false"
        data-testid="t"
        (pressedChange)="onChange($event.pressed)"
      ></span>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const span = screen.getByTestId('t')
    expect(span).toHaveAttribute('role', 'button')
    expect(span).toHaveAttribute('tabindex', '0')
    await user.keyboard('[Tab]')
    await user.keyboard('[Enter]')
    expect(onChange).toHaveBeenCalledTimes(1)
    await user.keyboard('[Space]')
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('className and styleFn are functions of the state; template listeners and attributes work', async () => {
    const calls = vi.fn()
    @Component({
      imports: [Toggle],
      template: `<button
        hamurToggle
        aria-label="bold"
        data-testid="t"
        [className]="cls"
        [styleFn]="style"
        (pointerdown)="calls('pointerdown')"
        (mousedown)="calls('mousedown')"
      ></button>`,
    })
    class Host {
      calls = calls
      cls = (state: { pressed: boolean }) => (state.pressed ? 'on' : 'off')
      style = (state: { pressed: boolean }) => ({ color: state.pressed ? 'red' : 'blue' })
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('t')
    expect(button).toHaveClass('off')
    expect(button).toHaveAttribute('aria-label', 'bold')
    await user.click(button)
    expect(button).toHaveClass('on')
    expect(button).not.toHaveClass('off')
    expect(button.style.color).toBe('red')
    expect(calls).toHaveBeenCalledWith('pointerdown')
    expect(calls).toHaveBeenCalledWith('mousedown')
  })

  it('in a ToggleGroup: multiple values, group disabled, one tab stop moved by the arrow keys', async () => {
    const onGroup = vi.fn()
    const disabled = signal(false)
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div
        hamurToggleGroup
        multiple
        [disabled]="disabled()"
        (valueChange)="onGroup($event.value)"
      >
        <button hamurToggle value="a" data-testid="a"></button>
        <button hamurToggle value="b" [disabled]="true" data-testid="b"></button>
        <button hamurToggle value="c" data-testid="c"></button>
      </div>`,
    })
    class Host {
      onGroup = onGroup
      disabled = disabled
    }
    const { user } = await render(Host)
    const [a, b, c] = ['a', 'b', 'c'].map((id) => screen.getByTestId(id))
    expect([a, b, c].map((el) => el.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    await user.click(a)
    await user.click(c)
    expect(onGroup.mock.calls.at(-1)![0]).toEqual(['a', 'c'])
    expect(a).toHaveAttribute('aria-pressed', 'true')
    a.focus()
    await user.keyboard('[ArrowRight]')
    expect(c).toHaveFocus()
    expect(c).toHaveAttribute('tabindex', '0')
    expect(a).toHaveAttribute('tabindex', '-1')
    disabled.set(true)
    await flush()
    expect(a).toHaveAttribute('data-disabled')
    expect(a).toHaveAttribute('aria-disabled', 'true')
  })

  it('in a Toolbar: a toggle group and a standalone toggle join the roving focus', async () => {
    @Component({
      imports: [Toggle, ToggleGroup, Toolbar],
      template: `<div hamurToolbarRoot>
        <button hamurToolbarButton data-testid="x"></button>
        <div hamurToggleGroup>
          <button hamurToggle value="a" data-testid="a"></button>
        </div>
        <button hamurToolbarButton hamurToggle data-testid="s"></button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('x').focus()
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('s')).toHaveFocus()
    await user.keyboard('[Space]')
    expect(screen.getByTestId('s')).toHaveAttribute('aria-pressed', 'true')
  })

  it('isPressed and isDisabled are signals of the state; TogglePressedChangeEvent types the output', async () => {
    const seen: TogglePressedChangeEvent[] = []
    const disabled = signal(false)
    @Component({
      imports: [Toggle],
      template: `<button
        hamurToggle
        [disabled]="disabled()"
        data-testid="t"
        (pressedChange)="seen.push($event)"
      ></button>`,
    })
    class Host {
      seen = seen
      disabled = disabled
      readonly toggle = viewChild.required(Toggle)
    }
    const { user, component } = await render(Host)
    const toggle = component.toggle()
    expect(toggle.isPressed()).toBe(false)
    expect(toggle.isDisabled()).toBe(false)
    await user.click(screen.getByTestId('t'))
    expect(toggle.isPressed()).toBe(true)
    expect(seen[0].pressed).toBe(true)
    disabled.set(true)
    await flush()
    expect(toggle.isDisabled()).toBe(true)
  })
})
