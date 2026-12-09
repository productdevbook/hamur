import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { render, screen } from './helpers'

describe('ToggleGroup smoke', () => {
  it('shares the pressed values with its toggles and emits changes', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div
        hamurToggleGroup
        data-testid="group"
        [defaultValue]="['one']"
        (valueChange)="onChange($event.value, $event.details)"
      >
        <button hamurToggle value="one" data-testid="one"></button>
        <button hamurToggle value="two" data-testid="two"></button>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const group = screen.getByTestId('group')
    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('data-orientation', 'horizontal')
    expect(group).not.toHaveAttribute('data-multiple')
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('two')).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByTestId('two'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toEqual(['two'])
    // One toggle at a time: the first is released.
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('two')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('two')).toHaveAttribute('data-pressed')
    await user.click(screen.getByTestId('two'))
    expect(onChange.mock.calls[1][0]).toEqual([])
  })

  it('presses several toggles with multiple, and reports the details of the toggle', async () => {
    const onGroupChange = vi.fn()
    const onToggleChange = vi.fn()
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div
        hamurToggleGroup
        multiple
        data-testid="group"
        (valueChange)="onGroupChange($event.value, $event.details)"
      >
        <button
          hamurToggle
          value="one"
          (pressedChange)="onToggleChange($event.pressed, $event.details)"
          data-testid="one"
        ></button>
        <button hamurToggle value="two" data-testid="two"></button>
      </div>`,
    })
    class Host {
      onGroupChange = onGroupChange
      onToggleChange = onToggleChange
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('data-multiple')
    await user.click(screen.getByTestId('one'))
    await user.click(screen.getByTestId('two'))
    expect(onGroupChange.mock.calls.map((call) => call[0])).toEqual([['one'], ['one', 'two']])
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('two')).toHaveAttribute('aria-pressed', 'true')
    // The details object is the one the toggle's own callback got.
    expect(onToggleChange.mock.calls[0][1]).toBe(onGroupChange.mock.calls[0][1])
  })

  it('does not change the value when the group cancels', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup (valueChange)="$event.details.cancel()">
        <button hamurToggle value="one" data-testid="one"></button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('one'))
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'false')
  })

  it('moves focus with the arrow keys, Home and End, and loops', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<button data-testid="before"></button>
        <div hamurToggleGroup [loopFocus]="loop()" [orientation]="orientation()">
          <button hamurToggle value="a" data-testid="a"></button>
          <button hamurToggle value="b" data-testid="b"></button>
          <button hamurToggle value="c" data-testid="c"></button>
        </div>`,
    })
    class Host {
      loop = signal(true)
      orientation = signal<'horizontal' | 'vertical'>('horizontal')
    }
    const { user, component, flush } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '-1')
    await user.tab()
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('b')).toHaveFocus()
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '0')
    await user.keyboard('{End}')
    expect(screen.getByTestId('c')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('c')).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByTestId('a')).toHaveFocus()
    component.orientation.set('vertical')
    await flush()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('b')).toHaveFocus()
    component.loop.set(false)
    await flush()
    await user.keyboard('{End}')
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('c')).toHaveFocus()
  })

  it('disables the whole group, or single toggles, and keeps them focusable', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `
        <div hamurToggleGroup disabled data-testid="group">
          <button hamurToggle value="one" data-testid="one"></button>
        </div>
        <div hamurToggleGroup>
          <button hamurToggle value="a" data-testid="a"></button>
          <button hamurToggle value="b" disabled data-testid="b"></button>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('one')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('one')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-disabled', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('one'))
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('one')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'false')
  })

  it('warns once when a toggle in a group with a value has none', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup [defaultValue]="['one']">
        <button hamurToggle></button>
        <button hamurToggle></button>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toContain('has no explicit `value` prop')
  })
})

describe('ToggleGroup translated tests', () => {
  // Upstream passes a `render` function to see the props the toggle gets.
  it('gives a grouped toggle the composite tab index', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup [defaultValue]="['left']">
        <button hamurToggle value="left" data-testid="left"></button>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('left')).toHaveAttribute('tabindex', '0')
  })
})

describe('Toggle back-to-back events in a group (zoneless)', () => {
  it('starts each click from the value the previous one set, for a controlled group', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div
        hamurToggleGroup
        multiple
        [value]="value()"
        (valueChange)="value.set($event.value); onChange($event.value)"
      >
        <button hamurToggle value="a" data-testid="a"></button>
        <button hamurToggle value="b" data-testid="b"></button>
      </div>`,
    })
    class Host {
      value = signal<readonly string[]>([])
      onChange = onChange
    }
    const { component, flush } = await render(Host)
    screen.getByTestId('a').click()
    screen.getByTestId('b').click()
    screen.getByTestId('a').click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'b'], ['b']])
    expect(component.value()).toEqual(['b'])
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'true')
  })

  it('does the same for an uncontrolled group', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup multiple>
        <button hamurToggle value="a" data-testid="a"></button>
      </div>`,
    })
    class Host {}
    const { flush } = await render(Host)
    screen.getByTestId('a').click()
    screen.getByTestId('a').click()
    screen.getByTestId('a').click()
    await flush()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'true')
  })
})
