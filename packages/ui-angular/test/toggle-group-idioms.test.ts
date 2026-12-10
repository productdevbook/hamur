import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'
import { render, screen } from './helpers'

describe('ToggleGroup idioms', () => {
  it('follows a controlled value, reporting the none reason and the click', async () => {
    const changes: any[] = []
    const value = signal<string[]>(['a'])
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup [value]="value()" (valueChange)="changes.push($event)">
        <button hamurToggle value="a" data-testid="a"></button>
        <button hamurToggle value="b" data-testid="b"></button>
      </div>`,
    })
    class Host {
      value = value
      changes = changes
    }
    const { user, flush } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toEqual(['b'])
    expect(changes[0].details.reason).toBe('none')
    expect(changes[0].details.event).toBeInstanceOf(Event)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'false')
    value.set(['b'])
    await flush()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'true')
  })

  it('exposes the state through exportAs and applies className and styleFn to it', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div
        hamurToggleGroup
        #g="hamurToggleGroup"
        multiple
        orientation="vertical"
        class="own"
        [className]="className"
        [styleFn]="styleFn"
        data-testid="group"
      >
        <button hamurToggle value="a">{{ g.state().multiple }}{{ g.isDisabled() }}</button>
      </div>`,
    })
    class Host {
      className = (state: { orientation: string }) => `o-${state.orientation}`
      styleFn = (state: { multiple: boolean }) => ({ '--m': state.multiple ? '1' : '0' })
    }
    await render(Host)
    const group = screen.getByTestId('group')
    expect(group).toHaveClass('own', 'o-vertical')
    expect(group.style.getPropertyValue('--m')).toBe('1')
    expect(group).toHaveAttribute('data-multiple')
    expect(group).toHaveTextContent('truefalse')
  })

  it('takes a bare disabled and a string className from the template', async () => {
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup disabled className="plain" data-testid="group">
        <button hamurToggle value="a" data-testid="a"></button>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('group')).toHaveClass('plain')
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
  })

  it('moves focus to a toggle added later and past one removed', async () => {
    const showB = signal(false)
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup>
        <button hamurToggle value="a" data-testid="a"></button>
        @if (showB()) {
          <button hamurToggle value="b" data-testid="b"></button>
        }
        <button hamurToggle value="c" data-testid="c"></button>
      </div>`,
    })
    class Host {
      showB = showB
    }
    const { user, flush } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('c')).toHaveFocus()
    screen.getByTestId('a').focus()
    showB.set(true)
    await flush()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('b')).toHaveFocus()
    showB.set(false)
    await flush()
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('c')).toHaveFocus()
    expect(screen.getByTestId('c')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1')
  })

  it('reverses the arrow keys in a right-to-left direction', async () => {
    @Component({
      imports: [Toggle, ToggleGroup, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurToggleGroup>
          <button hamurToggle value="a" data-testid="a"></button>
          <button hamurToggle value="b" data-testid="b"></button>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
  })

  it('calls pressedChange of the toggle before valueChange of the group, and a cancel there stops both', async () => {
    const order: string[] = []
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup (valueChange)="order.push('group')">
        <button
          hamurToggle
          value="a"
          (pressedChange)="order.push('toggle'); $event.details.cancel()"
          data-testid="a"
        ></button>
        <button
          hamurToggle
          value="b"
          (pressedChange)="order.push('toggle-b')"
          data-testid="b"
        ></button>
      </div>`,
    })
    class Host {
      order = order
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('a'))
    expect(order).toEqual(['toggle'])
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByTestId('b'))
    expect(order).toEqual(['toggle', 'toggle-b', 'group'])
  })

  it('leaves the keys to the toolbar, which moves across its items and the group toggles', async () => {
    @Component({
      imports: [Toolbar, Toggle, ToggleGroup],
      template: `<div hamurToolbarRoot>
        <button hamurToolbarButton data-testid="first">F</button>
        <div hamurToggleGroup>
          <button hamurToggle value="a" data-testid="a">A</button>
          <button hamurToggle value="b" data-testid="b">B</button>
        </div>
        <button hamurToolbarButton data-testid="last">L</button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('first').focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('last')).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(screen.getByTestId('first')).toHaveFocus()
    expect(screen.getByTestId('first')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '-1')
  })

  it('warns once for a toggle without a value in a group with a value', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Toggle, ToggleGroup],
      template: `<div hamurToggleGroup [defaultValue]="['a']">
        <button hamurToggle value="a"></button>
        <button hamurToggle></button>
      </div>`,
    })
    class Host {}
    try {
      await render(Host)
      const messages = error.mock.calls.map((call) => String(call[0]))
      expect(messages.filter((text) => text.includes('no explicit `value`'))).toHaveLength(1)
    } finally {
      error.mockRestore()
    }
  })

  it('works outside a group: the toggle keeps its own state', async () => {
    @Component({
      imports: [Toggle],
      template: `<button hamurToggle data-testid="t"></button>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('t'))
    expect(screen.getByTestId('t')).toHaveAttribute('aria-pressed', 'true')
  })
})
