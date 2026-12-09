import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Menu, createMenuHandle } from '../src/menu'
import type { MenuOpenChangeEvent } from '../src/menu'
import { isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurMenuRoot (openChange)="onOpenChange($event)" [defaultOpen]="defaultOpen">
    <button hamurMenuTrigger data-testid="trigger">Open</button>
    <ng-template hamurMenuPortal [keepMounted]="keepMounted">
      <div hamurMenuPositioner data-testid="positioner">
        <div hamurMenuPopup data-testid="popup" aria-label="Actions">
          <div hamurMenuItem data-testid="one" (click)="clicked('one')">One</div>
          <div hamurMenuItem data-testid="two" [disabled]="true">Two</div>
          <div hamurMenuItem data-testid="three" (click)="clicked('three')">Three</div>
          <div hamurMenuLinkItem data-testid="link">Link</div>
          <div hamurMenuGroup>
            <div hamurMenuGroupLabel data-testid="group-label">Group</div>
            <div hamurMenuItem data-testid="grouped">Grouped</div>
          </div>
          <div hamurMenuCheckboxItem data-testid="check" (checkedChange)="checkedChange($event.checked)">
            <span hamurMenuCheckboxItemIndicator data-testid="check-indicator">x</span>
            Check
          </div>
          <div hamurMenuRadioGroup [defaultValue]="'a'" (valueChange)="radio($event.value)">
            <div hamurMenuRadioItem value="a" data-testid="radio-a">
              <span hamurMenuRadioItemIndicator data-testid="radio-a-indicator">o</span>A
            </div>
            <div hamurMenuRadioItem value="b" data-testid="radio-b">B</div>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(options: { defaultOpen?: boolean; keepMounted?: boolean } = {}) {
  const onOpenChange = vi.fn()
  const clicked = vi.fn()
  const checkedChange = vi.fn()
  const radio = vi.fn()
  @Component({ imports: [Menu], template: TEMPLATE })
  class Host {
    defaultOpen = options.defaultOpen ?? false
    keepMounted = options.keepMounted ?? false
    onOpenChange = (event: MenuOpenChangeEvent) => onOpenChange(event.open, event.details)
    clicked = clicked
    checkedChange = checkedChange
    radio = radio
  }
  return { Host, onOpenChange, clicked, checkedChange, radio }
}

describe('Menu smoke', () => {
  it('opens through the trigger, sets the aria wiring and closes on item click', async () => {
    const { Host, onOpenChange, clicked } = create()
    const { user } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'menu')
    // A label the consumer wrote wins over the generated link to the trigger.
    expect(popup).toHaveAttribute('aria-label', 'Actions')
    expect(popup).not.toHaveAttribute('aria-labelledby')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    expect(screen.getByTestId('positioner')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('one')).toHaveAttribute('role', 'menuitem')
    expect(screen.getByTestId('two')).toHaveAttribute('aria-disabled', 'true')
    // Rendered in a portal, outside the host element, with the root's context.
    expect(popup.closest('[data-base-ui-portal]')?.parentElement).toBe(document.body)

    await user.click(screen.getByTestId('one'))
    expect(clicked).toHaveBeenCalledWith('one')
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'item-press' }),
    )
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not close or call handlers for a disabled item', async () => {
    const { Host, clicked } = create({ defaultOpen: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await user.click(screen.getByTestId('two'))
    expect(clicked).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeVisible()
  })

  it('opens with ArrowDown, moves the highlight with the keyboard and selects with Enter', async () => {
    const { Host, clicked } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await waitFor(() => expect(screen.getByTestId('one')).toHaveFocus())
    expect(screen.getByTestId('one')).toHaveAttribute('data-highlighted')
    await user.keyboard('{ArrowDown}')
    // The disabled item is focusable but skipped by the click, still part of the list order.
    await waitFor(() => expect(screen.getByTestId('two')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('three')).toHaveFocus())
    await user.keyboard('{Enter}')
    expect(clicked).toHaveBeenCalledWith('three')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(trigger).toHaveFocus()
  })

  it('focuses the item matching typed characters', async () => {
    const { Host } = create({ defaultOpen: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    screen.getByTestId('popup').focus()
    await user.keyboard('t')
    await waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Two'))
  })

  it('toggles a checkbox item and shows its indicator only while checked', async () => {
    const { Host, checkedChange } = create({ defaultOpen: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    const item = screen.getByTestId('check')
    expect(item).toHaveAttribute('role', 'menuitemcheckbox')
    expect(item).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByTestId('check-indicator')).toBe(null)
    await user.click(item)
    expect(checkedChange).toHaveBeenCalledWith(true)
    await waitFor(() => expect(screen.getByTestId('check-indicator')).toBeInTheDocument())
    expect(item).toHaveAttribute('aria-checked', 'true')
    expect(item).toHaveAttribute('data-checked')
  })

  it('selects a radio item inside a group', async () => {
    const { Host, radio } = create({ defaultOpen: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('radio-a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('radio-a-indicator')).toBeInTheDocument()
    await user.click(screen.getByTestId('radio-b'))
    expect(radio).toHaveBeenCalledWith('b')
  })

  it('labels a group with its label part', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    const group = screen.getByTestId('grouped').parentElement!
    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('aria-labelledby', screen.getByTestId('group-label').id)
  })

  it('keeps a keepMounted portal hidden while closed', async () => {
    const { Host } = create({ keepMounted: true })
    await render(Host)
    expect(screen.getByTestId('positioner')).toHaveAttribute('hidden')
    expect(screen.getByTestId('positioner')).not.toBeVisible()
  })

  it('opens a submenu with ArrowRight and closes it with ArrowLeft', async () => {
    @Component({
      imports: [Menu],
      template: `
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger data-testid="trigger">Open</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="popup">
                <div hamurMenuItem>First</div>
                <ng-container hamurMenuSubmenuRoot>
                  <div hamurMenuSubmenuTrigger data-testid="sub-trigger">More</div>
                  <ng-template hamurMenuPortal>
                    <div hamurMenuPositioner>
                      <div hamurMenuPopup data-testid="sub-popup">
                        <div hamurMenuItem data-testid="sub-item">Nested</div>
                      </div>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    const subTrigger = screen.getByTestId('sub-trigger')
    expect(subTrigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(subTrigger).toHaveAttribute('aria-expanded', 'false')
    subTrigger.focus()
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(screen.getByTestId('sub-popup')).toBeVisible())
    // VoiceOver on macOS drops aria-expanded for a keyboard-opened submenu (upstream behavior).
    expect(subTrigger).toHaveAttribute('data-popup-open')
    await waitFor(() => expect(screen.getByTestId('sub-item')).toHaveFocus())
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(screen.queryByTestId('sub-popup')).toBe(null))
    expect(screen.getByTestId('popup')).toBeVisible()
  })

  it.skipIf(isJSDOM)(
    'keeps the trigger and positioner reachable while a hover-opened menu is open',
    async () => {
      @Component({
        imports: [Menu],
        template: `
          <ng-container hamurMenuRoot>
            <button hamurMenuTrigger data-testid="trigger" openOnHover [delay]="0">Open</button>
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner data-testid="positioner">
                <div hamurMenuPopup style="width: 200px; height: 200px">
                  <div hamurMenuItem>One</div>
                </div>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {}
      await render(Host)
      const { userEvent: user } = await import('vitest/browser')
      const trigger = screen.getByTestId('trigger')
      // The trigger sits at the top left, where an unplaced positioner first renders: the popup
      // must be placed before the browser hit-tests it under the pointer, or the pointer "enters"
      // the popup and the hover interaction lifts its pointer-events block.
      expect(trigger.getBoundingClientRect().top).toBeLessThan(50)
      await user.hover(trigger)
      await waitFor(() => expect(screen.getByTestId('positioner')).toBeVisible())
      await new Promise((resolve) => {
        setTimeout(resolve, 100)
      })
      expect(trigger.style.pointerEvents).toBe('auto')
      expect(screen.getByTestId('positioner').style.pointerEvents).toBe('auto')
      // Off the menu, so the real pointer does not rest over the next test's elements. The body
      // still blocks pointer events here, so the move targets the root element.
      await user.hover(document.documentElement)
    },
  )

  it('reports a submenu hover open once', async () => {
    const subOpenChange = vi.fn()
    @Component({
      imports: [Menu],
      template: `
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger data-testid="trigger">Open</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="popup">
                <div hamurMenuItem data-testid="first">First</div>
                <ng-container hamurMenuSubmenuRoot (openChange)="subOpenChange($event)">
                  <div hamurMenuSubmenuTrigger data-testid="sub-trigger" [delay]="50">More</div>
                  <ng-template hamurMenuPortal>
                    <div hamurMenuPositioner>
                      <div hamurMenuPopup data-testid="sub-popup">
                        <div hamurMenuItem>Nested</div>
                      </div>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      subOpenChange = (event: MenuOpenChangeEvent) =>
        subOpenChange(event.open, event.details.reason)
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await user.hover(screen.getByTestId('first'))
    // One move enters the trigger: its open delay and its rest delay start together, so both run
    // before the zoneless change detection that renders the first open. The second must see the
    // submenu as open.
    await user.hover(screen.getByTestId('sub-trigger'))
    await new Promise((resolve) => {
      setTimeout(resolve, 150)
    })
    await waitFor(() => expect(screen.getByTestId('sub-popup')).toBeVisible())
    expect(subOpenChange).toHaveBeenCalledTimes(1)
    expect(subOpenChange).toHaveBeenCalledWith(true, 'trigger-hover')
  })

  it('opens from a detached trigger through a handle and passes the payload', async () => {
    const handle = createMenuHandle<string>()
    @Component({
      imports: [Menu],
      template: `
        <button hamurMenuTrigger [handle]="handle" [payload]="'hello'" data-testid="detached">
          Open
        </button>
        <ng-container hamurMenuRoot [handle]="handle" #menu="hamurMenuRoot">
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="popup">
                <div hamurMenuItem data-testid="payload">{{ menu.payload() }}</div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('detached')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('payload')).toHaveTextContent('hello')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('is destroyed while open without errors and removes its DOM', async () => {
    const { Host } = create({ defaultOpen: true })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const view = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    view.unmount()
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)
    expect(errors).not.toHaveBeenCalled()
  })

  it('lets a template listener stop the built-in handler with preventBaseUIHandler', async () => {
    @Component({
      imports: [Menu],
      template: `
        <ng-container hamurMenuRoot>
          <button
            hamurMenuTrigger
            data-testid="trigger"
            (mousedown)="$any($event).preventBaseUIHandler()"
            (click)="$any($event).preventBaseUIHandler()"
          >
            Open
          </button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner><div hamurMenuPopup data-testid="popup"></div></div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    expect(screen.queryByTestId('popup')).toBe(null)
  })
})
