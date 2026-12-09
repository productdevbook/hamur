import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Menu } from '../src/menu'
import { Popover } from '../src/popover'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar, injectToolbarRootContext } from '../src/toolbar'
import { Tooltip } from '../src/tooltip'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

describe('Toolbar smoke', () => {
  it('renders the roles, orientation and state attributes of every part', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot data-testid="root" orientation="vertical">
        <button hamurToolbarButton data-testid="button">Button</button>
        <a hamurToolbarLink href="https://base-ui.com" data-testid="link">Link</a>
        <div hamurToolbarSeparator data-testid="separator"></div>
        <div hamurToolbarGroup data-testid="group" [disabled]="true">
          <button hamurToolbarButton data-testid="grouped">Grouped</button>
        </div>
        <input hamurToolbarInput data-testid="input" />
      </div>`,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'toolbar')
    expect(root).toHaveAttribute('aria-orientation', 'vertical')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(root).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('button')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('button')).toHaveAttribute('data-focusable')
    expect(screen.getByTestId('link')).toHaveAttribute('data-orientation', 'vertical')
    // A separator lies across the toolbar.
    expect(screen.getByTestId('separator')).toHaveAttribute('role', 'separator')
    expect(screen.getByTestId('separator')).toHaveAttribute('aria-orientation', 'horizontal')
    const group = screen.getByTestId('group')
    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('grouped')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('input')).not.toHaveAttribute('data-disabled')
  })

  it('lets the separator orientation be overridden', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot>
        <div hamurToolbarSeparator data-testid="default"></div>
        <div hamurToolbarSeparator orientation="horizontal" data-testid="override"></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('default')).toHaveAttribute('aria-orientation', 'vertical')
    expect(screen.getByTestId('override')).toHaveAttribute('aria-orientation', 'horizontal')
  })

  it('throws a descriptive error when a part is outside the toolbar', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarSeparator></div>`,
    })
    class Host {}
    try {
      await expect(render(Host)).rejects.toThrow(
        'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('lets optional consumers read the toolbar from inside and outside it', async () => {
    @Component({ selector: 'toolbar-consumer', template: '<span>{{ text }}</span>' })
    class Consumer {
      text = injectToolbarRootContext(true)?.orientation() ?? 'outside'
    }
    @Component({
      imports: [Toolbar, Consumer],
      template: `<div>
        <toolbar-consumer />
        <div hamurToolbarRoot orientation="vertical"><toolbar-consumer /></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByText('outside')).toBeVisible()
    expect(screen.getByText('vertical')).toBeVisible()
  })

  it('disables the items but not the links, and keeps a disabled item focusable', async () => {
    const onClick = vi.fn()
    const onHover = vi.fn()
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot [disabled]="disabled()">
        <button
          hamurToolbarButton
          data-testid="button"
          (click)="onClick()"
          (mouseenter)="onHover()"
        >
          B
        </button>
        <button hamurToolbarButton data-testid="hard" [focusableWhenDisabled]="false">H</button>
        <a hamurToolbarLink href="https://base-ui.com" data-testid="link">Link</a>
        <input hamurToolbarInput data-testid="input" />
      </div>`,
    })
    class Host {
      disabled = signal(true)
      onClick = onClick
      onHover = onHover
    }
    const { user, component, flush } = await render(Host)
    const button = screen.getByTestId('button')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAttribute('data-disabled')
    expect(button).not.toHaveAttribute('disabled')
    expect(screen.getByTestId('hard')).toHaveAttribute('disabled')
    expect(screen.getByTestId('input')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('link')).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('link')).not.toHaveAttribute('aria-disabled')

    await user.hover(button)
    expect(onHover).toHaveBeenCalledTimes(1)
    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()

    component.disabled.set(false)
    await flush()
    expect(button).toHaveAttribute('aria-disabled', 'false')
    expect(button).not.toHaveAttribute('data-disabled')
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('prevents the click default action of a disabled input', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot>
        <input hamurToolbarInput [disabled]="true" data-testid="input" />
      </div>`,
    })
    class Host {}
    await render(Host)
    const input = screen.getByTestId('input')
    expect(await fireEvent.click(input)).toBe(false)
  })

  it('moves the roving focus with arrow keys pressed back to back in one task', async () => {
    const template = `<div hamurToolbarRoot [loopFocus]="loop()">
      <button hamurToolbarButton data-testid="one">1</button>
      <button hamurToolbarButton data-testid="two" [disabled]="true">2</button>
      <a hamurToolbarLink href="https://base-ui.com" data-testid="three">3</a>
      <div hamurToolbarGroup>
        <button hamurToolbarButton data-testid="four">4</button>
      </div>
      <input hamurToolbarInput data-testid="five" />
    </div>`
    @Component({ imports: [Toolbar], template })
    class Host {
      loop = signal(true)
    }
    const { user, component, flush } = await render(Host)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('one')).toHaveFocus()
    // Two presses without a flush between them: the second starts from the first's result.
    await user.keyboard('[ArrowRight][ArrowRight]')
    expect(screen.getByTestId('three')).toHaveFocus()
    await user.keyboard('[ArrowRight][ArrowRight]')
    expect(screen.getByTestId('five')).toHaveFocus()
    // The roving tab stop follows.
    expect(screen.getByTestId('five')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('one')).toHaveAttribute('tabindex', '-1')
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('one')).toHaveFocus()

    component.loop.set(false)
    await flush()
    // Without the loop, the first item is the end.
    await user.keyboard('[ArrowLeft]')
    expect(screen.getByTestId('one')).toHaveFocus()
  })

  it('skips a disabled item that is not focusable when disabled, even as the initial tab stop', async () => {
    @Component({
      imports: [Toolbar],
      template: `<div hamurToolbarRoot>
        <button
          hamurToolbarButton
          data-testid="one"
          [disabled]="true"
          [focusableWhenDisabled]="false"
        >
          1
        </button>
        <button hamurToolbarButton data-testid="two">2</button>
        <button hamurToolbarButton data-testid="three">3</button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('two')).toHaveAttribute('tabindex', '0'))
    expect(screen.getByTestId('one')).toHaveAttribute('tabindex', '-1')
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('two')).toHaveFocus()
    await user.keyboard('[ArrowLeft]')
    expect(screen.getByTestId('three')).toHaveFocus()
  })

  it('makes the toggles of a toggle group inside it items of the toolbar', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Toolbar, Toggle, ToggleGroup],
      template: `<div hamurToolbarRoot>
        <button hamurToolbarButton data-testid="first">First</button>
        <div
          hamurToggleGroup
          [defaultValue]="['a']"
          (valueChange)="onValueChange($event.value)"
          data-testid="group"
        >
          <button hamurToggle value="a" data-testid="a">A</button>
          <button hamurToggle value="b" data-testid="b">B</button>
        </div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('first')).toHaveFocus()
    await user.keyboard('[ArrowRight][ArrowRight]')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(onValueChange).toHaveBeenLastCalledWith(['b'])
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'true')
    // The group does not run a roving focus of its own.
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'group')
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('first')).toHaveFocus()
  })

  it('disables a toggle group with its toolbar or its toolbar group', async () => {
    @Component({
      imports: [Toolbar, Toggle, ToggleGroup],
      template: `<div hamurToolbarRoot>
        <div hamurToolbarGroup [disabled]="true">
          <div hamurToggleGroup data-testid="group">
            <button hamurToggle value="a" data-testid="a">A</button>
          </div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
  })
})

describe('Toolbar with other parts on the same element', () => {
  it('composes a toggle with a toolbar button', async () => {
    const onPressedChange = vi.fn()
    @Component({
      imports: [Toolbar, Toggle],
      template: `<div hamurToolbarRoot>
        <button
          hamurToolbarButton
          hamurToggle
          value="x"
          data-testid="toggle"
          (pressedChange)="onPressedChange($event.pressed)"
        >
          T
        </button>
        <button hamurToolbarButton data-testid="other">O</button>
      </div>`,
    })
    class Host {
      onPressedChange = onPressedChange
    }
    const { user } = await render(Host)
    const toggle = screen.getByTestId('toggle')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await user.keyboard('[Tab]')
    expect(toggle).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(onPressedChange).toHaveBeenLastCalledWith(true)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('other')).toHaveFocus()
  })

  it('opens a menu from a toolbar button and keeps the arrow keys inside the popup', async () => {
    const onKeyDown = vi.fn()
    @Component({
      imports: [Toolbar, Menu],
      template: `<div hamurToolbarRoot data-testid="root" (keydown)="onKeyDown($event)">
        <ng-container hamurMenuRoot>
          <button hamurToolbarButton hamurMenuTrigger data-testid="trigger">Menu</button>
          <ng-template hamurMenuPortal [keepMounted]="true" [container]="root()">
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="popup">
                <div hamurMenuItem data-testid="item">Item</div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <button hamurToolbarButton data-testid="next">Next</button>
      </div>`,
    })
    class Host {
      onKeyDown = onKeyDown
      root = signal<HTMLElement | null>(null)
      constructor() {
        queueMicrotask(() => this.root.set(document.querySelector('[data-testid="root"]')))
      }
    }
    const { user, flush } = await render(Host)
    await flush()
    const popup = screen.getByTestId('popup')
    onKeyDown.mockClear()
    // A navigation key in the popup does not reach the toolbar; other keys do.
    await fireEvent.keyDown(popup, { key: 'ArrowRight' })
    expect(onKeyDown).not.toHaveBeenCalled()
    await fireEvent.keyDown(popup, { key: 'F1' })
    expect(onKeyDown).toHaveBeenCalled()
    expect(onKeyDown.mock.calls.every(([event]) => event.key === 'F1')).toBe(true)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
  })

  it('keeps navigation keys inside a popover popup from the toolbar', async () => {
    @Component({
      imports: [Toolbar, Popover],
      template: `<div hamurToolbarRoot data-testid="root">
        <button hamurToolbarButton data-testid="first">First</button>
        <ng-container hamurPopoverRoot>
          <button hamurToolbarButton hamurPopoverTrigger data-testid="trigger">Open</button>
          <!-- Portaled inside the toolbar: a DOM event bubbles to it, as React's do through a portal. -->
          <ng-template hamurPopoverPortal [container]="root()">
            <div hamurPopoverPositioner>
              <div hamurPopoverPopup data-testid="popup">
                <button data-testid="inside">Inside</button>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <button hamurToolbarButton data-testid="last">Last</button>
      </div>`,
    })
    class Host {
      root = signal<HTMLElement | null>(null)
      constructor() {
        queueMicrotask(() => this.root.set(document.querySelector('[data-testid="root"]')))
      }
    }
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('first')).toHaveFocus()
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('trigger')).toHaveFocus()
    await user.keyboard('[Enter]')
    await waitFor(() => expect(screen.getByTestId('inside')).toHaveFocus())
    await user.keyboard('[ArrowRight]')
    expect(screen.getByTestId('inside')).toHaveFocus()
    expect(screen.getByTestId('last')).not.toHaveFocus()
  })

  it.skipIf(isJSDOM)('opens a tooltip on hover over a disabled toolbar button', async () => {
    @Component({
      imports: [Toolbar, Tooltip],
      // \`[disabled]\` on an element with both parts binds both inputs, and a disabled tooltip
      // trigger never opens: the toolbar group disables the button alone.
      template: `<div hamurToolbarRoot>
        <div hamurToolbarGroup [disabled]="true">
          <ng-container hamurTooltipRoot>
            <button hamurToolbarButton hamurTooltipTrigger [delay]="20" data-testid="trigger">
              Push
            </button>
            <ng-template hamurTooltipPortal>
              <div hamurTooltipPositioner>
                <div hamurTooltipPopup data-testid="popup">Nothing to push</div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).not.toHaveAttribute('disabled')
    expect(trigger).toHaveAttribute('aria-disabled', 'true')
    await user.hover(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
  })
})
