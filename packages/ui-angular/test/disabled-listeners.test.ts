import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Popover } from '../src/popover'
import { Switch } from '../src/switch'
import { fireEvent, render, screen } from './helpers'

const TYPES = ['click', 'keydown', 'pointerdown', 'mousedown'] as const

function listeners() {
  return { click: vi.fn(), keydown: vi.fn(), pointerdown: vi.fn(), mousedown: vi.fn() }
}

function press(element: HTMLElement) {
  element.focus()
  fireEvent.pointerDown(element)
  fireEvent.mouseDown(element)
  fireEvent.keyDown(element, { key: 'Enter' })
  fireEvent.keyUp(element, { key: 'Enter' })
  fireEvent.keyDown(element, { key: ' ' })
  fireEvent.keyUp(element, { key: ' ' })
  fireEvent.click(element)
}

describe('author listeners on a disabled pressable part', () => {
  it('does not call a Switch root template listener while disabled, and calls an enabled one', async () => {
    const off = listeners()
    const on = listeners()
    const checkedChange = vi.fn()
    @Component({
      imports: [Switch],
      template: `
        <span
          hamurSwitchRoot
          data-testid="off"
          [disabled]="true"
          (checkedChange)="checkedChange($event)"
          (click)="off.click($event)"
          (keydown)="off.keydown($event)"
          (pointerdown)="off.pointerdown($event)"
          (mousedown)="off.mousedown($event)"
          ><span hamurSwitchThumb></span
        ></span>
        <span
          hamurSwitchRoot
          data-testid="on"
          (click)="on.click($event)"
          (keydown)="on.keydown($event)"
          (pointerdown)="on.pointerdown($event)"
          (mousedown)="on.mousedown($event)"
          ><span hamurSwitchThumb></span
        ></span>
      `,
    })
    class Host {
      off = off
      on = on
      checkedChange = checkedChange
    }
    await render(Host)
    const disabledRoot = screen.getByTestId('off')
    const enabledRoot = screen.getByTestId('on')

    press(enabledRoot)
    for (const type of TYPES) {
      expect(on[type], `enabled ${type}`).toHaveBeenCalled()
    }

    const dispatched = vi.fn()
    document.addEventListener('click', dispatched, true)
    press(disabledRoot)
    document.removeEventListener('click', dispatched, true)
    for (const type of TYPES) {
      expect(off[type], `disabled ${type}`).not.toHaveBeenCalled()
    }
    expect(dispatched).toHaveBeenCalledTimes(1)
    expect(checkedChange).not.toHaveBeenCalled()
    expect(disabledRoot).toHaveAttribute('aria-checked', 'false')
  })

  it('sends no click for Enter and Space on a disabled Switch root', async () => {
    @Component({
      imports: [Switch],
      template: `<span hamurSwitchRoot data-testid="root" [disabled]="true"
        ><span hamurSwitchThumb></span
      ></span>`,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    const clicks = vi.fn()
    document.addEventListener('click', clicks, true)
    root.focus()
    fireEvent.keyDown(root, { key: 'Enter' })
    fireEvent.keyDown(root, { key: ' ' })
    fireEvent.keyUp(root, { key: ' ' })
    document.removeEventListener('click', clicks, true)
    expect(clicks).not.toHaveBeenCalled()
  })

  it('does not call a Popover trigger template listener while disabled, and calls an enabled one', async () => {
    const off = listeners()
    const on = listeners()
    @Component({
      imports: [Popover],
      template: `
        <ng-container hamurPopoverRoot>
          <span
            hamurPopoverTrigger
            data-testid="off"
            [nativeButton]="false"
            [disabled]="true"
            (click)="off.click($event)"
            (keydown)="off.keydown($event)"
            (pointerdown)="off.pointerdown($event)"
            (mousedown)="off.mousedown($event)"
            >Off</span
          >
        </ng-container>
        <ng-container hamurPopoverRoot>
          <span
            hamurPopoverTrigger
            data-testid="on"
            [nativeButton]="false"
            (click)="on.click($event)"
            (keydown)="on.keydown($event)"
            (pointerdown)="on.pointerdown($event)"
            (mousedown)="on.mousedown($event)"
            >On</span
          >
        </ng-container>
      `,
    })
    class Host {
      off = off
      on = on
    }
    await render(Host)
    const disabledTrigger = screen.getByTestId('off')

    press(screen.getByTestId('on'))
    for (const type of TYPES) {
      expect(on[type], `enabled ${type}`).toHaveBeenCalled()
    }

    const dispatched = vi.fn()
    document.addEventListener('click', dispatched, true)
    press(disabledTrigger)
    document.removeEventListener('click', dispatched, true)
    for (const type of TYPES) {
      expect(off[type], `disabled ${type}`).not.toHaveBeenCalled()
    }
    expect(dispatched).toHaveBeenCalledTimes(1)
    expect(disabledTrigger).toHaveAttribute('aria-expanded', 'false')
  })
})
