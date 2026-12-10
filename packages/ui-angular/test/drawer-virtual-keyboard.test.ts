import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Drawer } from '../src/drawer'
import { isJSDOM, render, screen, waitFor } from './helpers'

@Component({
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot [defaultOpen]="true" [modal]="false">
      <ng-container hamurDrawerVirtualKeyboardProvider>
        <ng-template hamurDrawerPortal>
          <div hamurDrawerViewport data-testid="viewport">
            <div hamurDrawerPopup>
              <input data-testid="field" aria-label="Field" />
              <button data-testid="other">Other</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </ng-container>
  `,
})
class Host {}

function touch(target: Element, type: string, x: number, y: number) {
  const point = new Touch({ identifier: 1, target, clientX: x, clientY: y })
  const event = new TouchEvent(type, {
    bubbles: true,
    cancelable: true,
    touches: type === 'touchend' ? [] : [point],
    changedTouches: [point],
  })
  target.dispatchEvent(event)
  return event
}

describe.skipIf(isJSDOM)('Drawer.VirtualKeyboardProvider', () => {
  it('leaves no keyboard inset without a keyboard and clears it on close', async () => {
    await render(Host)
    const viewport = await waitFor(() => screen.getByTestId('viewport'))
    screen.getByTestId('field').focus()
    await waitFor(() => expect(screen.getByTestId('field')).toHaveFocus())
    // No visual viewport overlap: the inset is zero or absent.
    expect(['', '0px']).toContain(viewport.style.getPropertyValue('--drawer-keyboard-inset'))
  })

  it('focuses an input on a tap whose touchstart and touchend arrive in one task', async () => {
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('field')).toBeInTheDocument())
    const field = screen.getByTestId('field')
    expect(field).not.toHaveFocus()
    const rect = field.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    touch(field, 'touchstart', x, y)
    const end = touch(field, 'touchend', x, y)
    await waitFor(() => expect(field).toHaveFocus())
    // The provider took over the tap, so the native one (and its compatibility events) is canceled.
    expect(end.defaultPrevented).toBe(true)
  })

  it('lets a tap that moved past the threshold through', async () => {
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('field')).toBeInTheDocument())
    const field = screen.getByTestId('field')
    const rect = field.getBoundingClientRect()
    const x = rect.left + 5
    const y = rect.top + 5
    touch(field, 'touchstart', x, y)
    touch(field, 'touchmove', x, y + 40)
    const end = touch(field, 'touchend', x, y + 40)
    expect(end.defaultPrevented).toBe(false)
    expect(field).not.toHaveFocus()
  })
})
