import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Tooltip, createTooltipHandle } from '../src/tooltip'
import type { TooltipOpenChangeEvent } from '../src/tooltip'
import { fireEvent, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurTooltipRoot [open]="open()" [defaultOpen]="defaultOpen"
    (openChange)="onOpenChange($event)">
    <!-- Room above the trigger, so the popup does not flip in a real browser. -->
    <button type="button" hamurTooltipTrigger data-testid="trigger" [delay]="delay"
      style="margin-top: 200px">Hover</button>
    <ng-template hamurTooltipPortal>
      <div hamurTooltipPositioner data-testid="positioner">
        <div hamurTooltipPopup data-testid="popup">
          <div hamurTooltipArrow data-testid="arrow"></div>
          Tooltip
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(options: { defaultOpen?: boolean; delay?: number } = {}) {
  const onOpenChange = vi.fn()
  @Component({ imports: [Tooltip], template: TEMPLATE })
  class Host {
    open = signal<boolean | undefined>(undefined)
    defaultOpen = options.defaultOpen ?? false
    delay = options.delay ?? 0
    onOpenChange = (event: TooltipOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onOpenChange }
}

async function hover(element: HTMLElement) {
  await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
  await fireEvent.mouseEnter(element)
  await fireEvent.mouseMove(element)
}

describe('Tooltip smoke', () => {
  it('opens on hover and closes when the pointer leaves', async () => {
    const { Host, onOpenChange } = create()
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBe(null)

    await hover(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-hover' }),
    )
    expect(trigger).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-side', 'top')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
    // The popup is in a portal element appended to the body.
    const popup = screen.getByTestId('popup')
    expect(popup.closest('[data-base-ui-portal]')?.parentElement).toBe(document.body)

    await fireEvent.mouseLeave(trigger)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'trigger-hover' }),
    )
  })

  it('opens on focus and closes on Escape', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('trigger')).toHaveFocus()
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('waits for the delay before opening', async () => {
    const { Host } = create({ delay: 100 })
    await render(Host)
    await hover(screen.getByTestId('trigger'))
    expect(screen.queryByTestId('popup')).toBe(null)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
  })

  // Translates TooltipRoot.detached-triggers "should switch to a rendered disabled button trigger
  // when trigger hover is enabled": a natively disabled element needs `[attr.disabled]`, since
  // `disabled` is the trigger's input.
  it('switches to a natively disabled detached trigger on hover', async () => {
    @Component({
      imports: [Tooltip],
      template: `
        <div>
          <button
            type="button"
            hamurTooltipTrigger
            [handle]="handle"
            [payload]="1"
            [delay]="0"
            style="pointer-events: none"
          >
            Trigger 1
          </button>
          <button
            type="button"
            hamurTooltipTrigger
            [handle]="handle"
            [payload]="2"
            [delay]="0"
            [attr.disabled]="''"
            style="pointer-events: none"
          >
            Trigger 2
          </button>
          <ng-container hamurTooltipRoot [handle]="handle" #root="hamurTooltipRoot">
            <ng-template hamurTooltipPortal>
              <div hamurTooltipPositioner>
                <div hamurTooltipPopup>
                  <span data-testid="content">{{ root.payload() }}</span>
                </div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      `,
    })
    class Host {
      handle = createTooltipHandle<number>()
    }
    await render(Host)
    const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
    const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
    expect(trigger2).toBeDisabled()

    await fireEvent.mouseEnter(trigger1)
    await fireEvent.mouseMove(trigger1)
    await waitFor(() => expect(screen.getByTestId('content').textContent).toBe('1'))

    await fireEvent.mouseLeave(trigger1)
    await fireEvent.mouseEnter(trigger2)
    await fireEvent.mouseMove(trigger2)
    await waitFor(() => expect(screen.getByTestId('content').textContent).toBe('2'))
  })
})
