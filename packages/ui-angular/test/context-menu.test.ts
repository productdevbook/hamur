import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import type { MenuOpenChangeEvent } from '../src/menu'
import { fireEvent, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurContextMenuRoot (openChange)="onOpenChange($event)">
    <div hamurContextMenuTrigger data-testid="trigger">Right click here</div>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner data-testid="positioner">
        <div hamurMenuPopup>
          <div hamurMenuItem>Copy</div>
          <div hamurMenuSeparator></div>
          <div hamurMenuItem>Paste</div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create() {
  const onOpenChange = vi.fn()
  @Component({ imports: [ContextMenu], template: TEMPLATE })
  class Host {
    onOpenChange = (event: MenuOpenChangeEvent) => onOpenChange(event.open, event.details.reason)
  }
  return { Host, onOpenChange }
}

describe('ContextMenu smoke', () => {
  it('opens at the pointer on right click and closes when an item is pressed', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByRole('menu')).toBe(null)

    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 40,
      clientY: 60,
    })
    await fireEvent(trigger, event)
    // The browser's own menu is suppressed.
    expect(event.defaultPrevented).toBe(true)
    const menu = await screen.findByRole('menu')
    await waitFor(() => expect(menu).toBeVisible())
    expect(trigger).toHaveAttribute('data-popup-open', '')
    expect(onOpenChange).toHaveBeenLastCalledWith(true, 'trigger-press')

    await user.click(screen.getByRole('menuitem', { name: 'Paste' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(false, 'item-press')
    expect(trigger).not.toHaveAttribute('data-popup-open')
  })

  it('opens on a long touch press and marks the area while it is pending', async () => {
    const { Host, onOpenChange } = create()
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    const pointer = (type: string) =>
      fireEvent(
        trigger,
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          clientX: 10,
          clientY: 10,
        }),
      )
    expect(trigger).not.toHaveAttribute('data-pressing')

    await pointer('pointerdown')
    await waitFor(() => expect(trigger).toHaveAttribute('data-pressing', ''))
    expect(screen.queryByRole('menu')).toBe(null)

    await screen.findByRole('menu', undefined, { timeout: 2000 })
    await waitFor(() => expect(trigger).not.toHaveAttribute('data-pressing'))
    expect(onOpenChange).toHaveBeenLastCalledWith(true, 'trigger-press')
    await pointer('pointerup')
  })

  it('closes on a mouse release outside the menu after a long right press', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { Host, onOpenChange } = create()
      await render(Host)
      await fireEvent(
        screen.getByTestId('trigger'),
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
      )
      await screen.findByRole('menu')
      vi.advanceTimersByTime(501)
      await fireEvent(document.body, new MouseEvent('mouseup', { bubbles: true }))
      await waitFor(() => expect(screen.queryByRole('menu')).toBe(null))
      expect(onOpenChange).toHaveBeenLastCalledWith(false, 'cancel-open')
    } finally {
      vi.useRealTimers()
    }
  })
})
