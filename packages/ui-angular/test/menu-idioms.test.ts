import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import { Menu, createMenuHandle } from '../src/menu'
import type { MenuHandle } from '../src/menu'
import { fireEvent, render, screen, waitFor, withState } from './helpers'

const opened = async (user: { click(element: Element): Promise<void> }, id = 'trigger') => {
  await user.click(screen.getByTestId(id))
  await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
}

describe('Menu idioms', () => {
  it('exposes the state through exportAs and applies className and styleFn to the parts', async () => {
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuRoot #r="hamurMenuRoot">
        <button
          hamurMenuTrigger
          #t="hamurMenuTrigger"
          [className]="cls"
          [styleFn]="style"
          data-testid="trigger"
        >
          Open
        </button>
        <span data-testid="state">{{ t.state().open }}{{ t.state().disabled }}</span>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner [className]="cls" data-testid="positioner">
            <div hamurMenuPopup #p="hamurMenuPopup" [className]="cls" data-testid="popup">
              <div hamurMenuItem [className]="itemCls" data-testid="a">A</div>
              <div hamurMenuItem [className]="itemCls" [disabled]="true" data-testid="b">B</div>
              <div hamurMenuCheckboxItem [className]="checkCls" data-testid="check">
                <span hamurMenuCheckboxItemIndicator [className]="cls" data-testid="check-ind"
                  >x</span
                >
              </div>
              <div hamurMenuRadioGroup [defaultValue]="'r'" [className]="cls" data-testid="rg">
                <div hamurMenuRadioItem value="r" [className]="checkCls" data-testid="radio">
                  <span hamurMenuRadioItemIndicator [className]="cls" data-testid="radio-ind"
                    >o</span
                  >
                </div>
              </div>
              <div hamurMenuGroup [className]="cls" data-testid="group">
                <div hamurMenuGroupLabel [className]="cls" data-testid="label">G</div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      cls = withState(() => 'x')
      itemCls = withState((state: { disabled: boolean; highlighted: boolean }) =>
        state.disabled ? 'dis' : state.highlighted ? 'hi' : 'idle',
      )
      checkCls = withState((state: { checked: boolean }) => (state.checked ? 'on' : 'off'))
      style = withState((state: { open: boolean }) => ({ '--o': state.open ? '1' : '0' }))
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveClass('x')
    expect(trigger.style.getPropertyValue('--o')).toBe('0')
    expect(screen.getByTestId('state')).toHaveTextContent('falsefalse')
    await opened(user)
    expect(trigger.style.getPropertyValue('--o')).toBe('1')
    expect(screen.getByTestId('state')).toHaveTextContent('truefalse')
    for (const id of ['positioner', 'popup', 'rg', 'group', 'label']) {
      expect(screen.getByTestId(id)).toHaveClass('x')
    }
    expect(screen.getByTestId('a')).toHaveClass('idle')
    expect(screen.getByTestId('b')).toHaveClass('dis')
    expect(screen.getByTestId('check')).toHaveClass('off')
    expect(screen.getByTestId('radio')).toHaveClass('on')
    expect(screen.getByTestId('radio-ind')).toHaveClass('x')
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('a')).toHaveClass('hi'))
  })

  it('reports the open change with a reason, honors cancel, and completes', async () => {
    const onOpen = vi.fn()
    const onComplete = vi.fn()
    const cancel = signal(true)
    @Component({
      imports: [Menu],
      template: `<ng-container
        hamurMenuRoot
        (openChange)="change($event)"
        (openChangeComplete)="onComplete($event)"
      >
        <button hamurMenuTrigger data-testid="trigger">Open</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup"><div hamurMenuItem>A</div></div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      onComplete = onComplete
      change(event: { open: boolean; details: { reason: string; cancel(): void } }) {
        onOpen(event.open, event.details.reason)
        if (cancel()) event.details.cancel()
      }
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpen).toHaveBeenLastCalledWith(true, 'trigger-press')
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(onComplete).not.toHaveBeenCalled()
    cancel.set(false)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await waitFor(() => expect(onComplete).toHaveBeenLastCalledWith(true))
    await user.keyboard('{Escape}')
    expect(onOpen).toHaveBeenLastCalledWith(false, 'escape-key')
    await waitFor(() => expect(onComplete).toHaveBeenLastCalledWith(false))
  })

  it('opens and closes a controlled menu and gives actionsRef its close action', async () => {
    const actionsRef = { current: null as { close(): void; unmount(): void } | null }
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuRoot [open]="open()" [actionsRef]="actionsRef">
        <button hamurMenuTrigger data-testid="trigger">Open</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup"><div hamurMenuItem>A</div></div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      open = signal(false)
      actionsRef = actionsRef
    }
    const { component, flush } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    component.open.set(true)
    await flush()
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-expanded', 'true')
    expect(actionsRef.current).not.toBe(null)
    component.open.set(false)
    await flush()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(typeof actionsRef.current!.close).toBe('function')
    expect(typeof actionsRef.current!.unmount).toBe('function')
  })

  it('reports the highlighted item and the root members', async () => {
    const onHighlight = vi.fn()
    @Component({
      imports: [Menu],
      template: `<ng-container
        hamurMenuRoot
        #r="hamurMenuRoot"
        (itemHighlighted)="onHighlight($event)"
      >
        <button hamurMenuTrigger data-testid="trigger" payload="p1">Open</button>
        <span data-testid="payload">{{ r.payload() }}</span>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup">
              <div hamurMenuItem data-testid="a">A</div>
              <div hamurMenuItem data-testid="b">B</div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      onHighlight = (event: { item: HTMLElement | undefined; details: { reason: string } }) =>
        onHighlight(event.item?.dataset['testid'], event.details.reason)
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('payload')).toHaveTextContent('p1')
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(onHighlight).toHaveBeenCalledWith('a', 'keyboard'))
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(onHighlight).toHaveBeenLastCalledWith('b', 'keyboard'))
    expect(screen.getByTestId('b')).toHaveAttribute('data-highlighted')
  })

  it('toggles a checkbox item, controlled and uncontrolled, with its change details', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuRoot [defaultOpen]="true">
        <button hamurMenuTrigger>Open</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup">
              <div
                hamurMenuCheckboxItem
                [defaultChecked]="true"
                (checkedChange)="change('free', $event)"
                data-testid="free"
              >
                <span hamurMenuCheckboxItemIndicator data-testid="free-ind">x</span>
              </div>
              <div
                hamurMenuCheckboxItem
                [checked]="false"
                (checkedChange)="change('held', $event)"
                data-testid="held"
              >
                <span hamurMenuCheckboxItemIndicator data-testid="held-ind">x</span>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      change(name: string, event: { checked: unknown; details: unknown }) {
        onChange(name, event.checked, (event.details as { reason: string }).reason)
      }
    }
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('free')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('free-ind')).toBeVisible()
    expect(screen.queryByTestId('held-ind')).toBe(null)
    await user.click(screen.getByTestId('free'))
    expect(onChange).toHaveBeenLastCalledWith('free', false, 'item-press')
    expect(screen.getByTestId('popup')).toBeVisible()
    await waitFor(() => expect(screen.getByTestId('free')).toHaveAttribute('aria-checked', 'false'))
    await user.click(screen.getByTestId('held'))
    expect(onChange).toHaveBeenLastCalledWith('held', true, 'item-press')
    expect(screen.getByTestId('held')).toHaveAttribute('aria-checked', 'false')
  })

  it('selects radio items with the group value and disables them with the group', async () => {
    const onValue = vi.fn()
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuRoot [defaultOpen]="true">
        <button hamurMenuTrigger>Open</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup">
              <div hamurMenuRadioGroup [defaultValue]="'a'" (valueChange)="onValue($event)">
                <div hamurMenuRadioItem value="a" data-testid="a">A</div>
                <div hamurMenuRadioItem value="b" data-testid="b">B</div>
              </div>
              <div hamurMenuRadioGroup [disabled]="true" [defaultValue]="'c'">
                <div hamurMenuRadioItem value="c" data-testid="c">C</div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      onValue = (event: { value: unknown; details: unknown }) =>
        onValue(event.value, (event.details as { reason: string }).reason)
    }
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('c')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('b'))
    expect(onValue).toHaveBeenLastCalledWith('b', 'item-press')
    await waitFor(() => expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
  })

  it('keeps a link item open on click by default and closes an item that asks to', async () => {
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuRoot [defaultOpen]="true">
        <button hamurMenuTrigger>Open</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup">
              <a hamurMenuLinkItem href="#x" data-testid="link" (click)="$event.preventDefault()"
                >L</a
              >
              <div hamurMenuCheckboxItem [closeOnClick]="true" data-testid="check">C</div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await user.click(screen.getByTestId('link'))
    expect(screen.getByTestId('popup')).toBeVisible()
    await user.click(screen.getByTestId('check'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens a submenu and reports its state through the submenu trigger', async () => {
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuRoot [defaultOpen]="true">
        <button hamurMenuTrigger>Open</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup">
              <ng-container hamurMenuSubmenuRoot>
                <div
                  hamurMenuSubmenuTrigger
                  #s="hamurMenuSubmenuTrigger"
                  [className]="cls"
                  data-testid="sub-trigger"
                >
                  More
                </div>
                <ng-template hamurMenuPortal>
                  <div hamurMenuPositioner>
                    <div hamurMenuPopup data-testid="sub-popup">
                      <div hamurMenuItem data-testid="sub-item">Sub</div>
                    </div>
                  </div>
                </ng-template>
              </ng-container>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      cls = withState((state: { open: boolean; highlighted: boolean }) =>
        state.open ? 'open' : state.highlighted ? 'hi' : 'idle',
      )
    }
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    const trigger = screen.getByTestId('sub-trigger')
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveClass('idle')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('sub-popup')).toBeVisible())
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveClass('open')
  })

  it('opens from detached triggers through a handle and closes through it', async () => {
    @Component({
      imports: [Menu],
      template: `<button hamurMenuTrigger [handle]="handle" id="t1" payload="one" data-testid="t1">
          One
        </button>
        <button hamurMenuTrigger [handle]="handle" id="t2" payload="two" data-testid="t2">
          Two
        </button>
        <ng-container hamurMenuRoot [handle]="handle" #r="hamurMenuRoot">
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="popup">
                <div hamurMenuItem>A</div>
                <span data-testid="payload">{{ r.payload() }}</span>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle: MenuHandle<string> = createMenuHandle<string>()
    }
    const { user, component } = await render(Host)
    expect(component.handle.isOpen).toBe(false)
    await opened(user, 't2')
    expect(component.handle.isOpen).toBe(true)
    expect(screen.getByTestId('payload')).toHaveTextContent('two')
    component.handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(component.handle.isOpen).toBe(false)
    component.handle.open('t1')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('payload')).toHaveTextContent('one')
  })

  it('filters through the provider and reports the query', async () => {
    const onValue = vi.fn()
    @Component({
      imports: [Menu],
      template: `<ng-container hamurMenuFilterProvider (valueChange)="change($event)">
        <ng-container hamurMenuRoot [defaultOpen]="true">
          <button hamurMenuTrigger>Open</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="popup">
                <input hamurMenuInput aria-label="Filter" />
                <button hamurMenuClear data-testid="clear">x</button>
                <div hamurMenuEmpty data-testid="empty">None</div>
                <div hamurMenuList>
                  <div hamurMenuItem data-testid="a">Apple</div>
                  <div hamurMenuItem data-testid="b">Banana</div>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </ng-container>`,
    })
    class Host {
      change = (event: { value: string; details: { reason: string } }) =>
        onValue(event.value, event.details.reason)
    }
    const { user } = await render(Host)
    const input = await screen.findByRole('searchbox', { name: 'Filter' })
    await user.type(input, 'ban')
    await waitFor(() => expect(screen.queryByTestId('a')).toBe(null))
    expect(screen.getByTestId('b')).toBeVisible()
    expect(onValue).toHaveBeenLastCalledWith('ban', 'input-change')
    await user.clear(input)
    await user.type(input, 'zzz')
    await waitFor(() => expect(screen.getByTestId('empty')).toBeVisible())
    await user.click(screen.getByTestId('clear'))
    await waitFor(() => expect(screen.getByTestId('a')).toBeVisible())
    expect(onValue).toHaveBeenLastCalledWith('', 'clear-press')
  })

  it('opens a context menu with its trigger state and reports the open change', async () => {
    const onOpen = vi.fn()
    @Component({
      imports: [ContextMenu],
      template: `<ng-container hamurContextMenuRoot (openChange)="change($event)">
        <div
          hamurContextMenuTrigger
          #t="hamurContextMenuTrigger"
          [className]="cls"
          data-testid="trigger"
        >
          Area
        </div>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner>
            <div hamurMenuPopup data-testid="popup"><div hamurMenuItem>Copy</div></div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      cls = withState((state: { open: boolean }) => (state.open ? 'open' : 'closed'))
      change = (event: { open: boolean; details: { reason: string } }) =>
        onOpen(event.open, event.details.reason)
    }
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveClass('closed')
    await fireEvent(
      trigger,
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }),
    )
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(trigger).toHaveClass('open')
    expect(onOpen).toHaveBeenLastCalledWith(true, 'trigger-press')
  })

  it('throws a part rendered outside a menu root', async () => {
    @Component({
      imports: [Menu],
      template: `<div hamurMenuPopup></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/Menu/)
  })
})
