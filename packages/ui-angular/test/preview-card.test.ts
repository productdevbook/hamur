import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { PreviewCard, createPreviewCardHandle } from '../src/preview-card'
import type { PreviewCardOpenChangeEvent } from '../src/preview-card'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurPreviewCardRoot [open]="open()" [defaultOpen]="defaultOpen"
    (openChange)="onOpenChange($event)">
    <a href="#" hamurPreviewCardTrigger data-testid="trigger" [delay]="delay" [closeDelay]="closeDelay">Link</a>
    <ng-template hamurPreviewCardPortal>
      <div hamurPreviewCardBackdrop data-testid="backdrop"></div>
      <div hamurPreviewCardPositioner data-testid="positioner">
        <div hamurPreviewCardPopup data-testid="popup">
          <div hamurPreviewCardArrow data-testid="arrow"></div>
          <div hamurPreviewCardViewport data-testid="viewport"><span data-testid="content">Card</span></div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(options: { defaultOpen?: boolean; delay?: number; closeDelay?: number } = {}) {
  const onOpenChange = vi.fn()
  @Component({ imports: [PreviewCard], template: TEMPLATE })
  class Host {
    open = signal<boolean | undefined>(undefined)
    defaultOpen = options.defaultOpen ?? false
    delay = options.delay ?? 0
    closeDelay = options.closeDelay ?? 0
    onOpenChange = (event: PreviewCardOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onOpenChange }
}

async function hover(element: HTMLElement) {
  await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
  await fireEvent.mouseEnter(element)
  await fireEvent.mouseMove(element)
}

describe('PreviewCard smoke', () => {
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
    const positioner = screen.getByTestId('positioner')
    expect(positioner).toHaveAttribute('data-side', 'bottom')
    expect(positioner).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('backdrop').style.pointerEvents).toBe('none')
    // The viewport wraps its content in a `data-current` container, written as `data-current=""`.
    expect(screen.getByTestId('viewport').querySelector('[data-current]')).toHaveAttribute(
      'data-current',
      '',
    )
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
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('trigger')).toHaveFocus()
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-focus' }),
    )
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('waits for the delay before opening', async () => {
    const { Host } = create({ delay: 100 })
    await render(Host)
    await hover(screen.getByTestId('trigger'))
    expect(screen.queryByTestId('popup')).toBe(null)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
  })

  it('follows the controlled open input', async () => {
    const { Host, onOpenChange } = create({ defaultOpen: true })
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    component.open.set(false)
    await flush()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).not.toHaveBeenCalled()
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
  })

  it('closes on an outside press', async () => {
    const { Host, onOpenChange } = create({ defaultOpen: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await user.click(document.body)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('ends closed when the pointer enters and leaves back to back in one task', async () => {
    const { Host } = create({ delay: 0, closeDelay: 0 })
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    trigger.dispatchEvent(new MouseEvent('mouseenter'))
    trigger.dispatchEvent(new MouseEvent('mouseleave'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    // No open timer outlived the leave: the card does not appear later.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(trigger).not.toHaveAttribute('data-popup-open')
  })

  it('reports each of two focus changes in one task', async () => {
    const { Host, onOpenChange } = create()
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    trigger.focus()
    trigger.blur()
    trigger.focus()
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(onOpenChange.mock.calls.filter((call) => call[0] === true).length).toBeGreaterThan(0)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(true)
  })

  it('switches between detached triggers and shows the payload of the active one', async () => {
    @Component({
      imports: [PreviewCard],
      template: `
        <div>
          <a href="#" hamurPreviewCardTrigger [handle]="handle" [payload]="1" [delay]="0">One</a>
          <a href="#" hamurPreviewCardTrigger [handle]="handle" [payload]="2" [delay]="0">Two</a>
          <ng-container hamurPreviewCardRoot [handle]="handle" #root="hamurPreviewCardRoot">
            <ng-template hamurPreviewCardPortal>
              <div hamurPreviewCardPositioner>
                <div hamurPreviewCardPopup>
                  <span data-testid="content">{{ root.payload() }}</span>
                </div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      `,
    })
    class Host {
      handle = createPreviewCardHandle<number>()
    }
    await render(Host)
    const one = screen.getByRole('link', { name: 'One' })
    const two = screen.getByRole('link', { name: 'Two' })

    await hover(one)
    await waitFor(() => expect(screen.getByTestId('content').textContent).toBe('1'))
    await fireEvent.mouseLeave(one)
    await hover(two)
    await waitFor(() => expect(screen.getByTestId('content').textContent).toBe('2'))
  })

  it('opens and closes through the handle', async () => {
    const handle = createPreviewCardHandle<number>()
    @Component({
      imports: [PreviewCard],
      template: `
        <a href="#" hamurPreviewCardTrigger [handle]="handle" id="detached">Link</a>
        <ng-container hamurPreviewCardRoot [handle]="handle">
          <ng-template hamurPreviewCardPortal>
            <div hamurPreviewCardPositioner>
              <div hamurPreviewCardPopup data-testid="popup">Card</div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    await render(Host)
    expect(handle.isOpen).toBe(false)
    handle.open('detached')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(handle.isOpen).toBe(false)
  })
})

describe.skipIf(isJSDOM)('PreviewCard viewport layout', () => {
  it('measures the positioner size with the content already in the data-current container', async () => {
    @Component({
      imports: [PreviewCard],
      template: `
        <ng-container hamurPreviewCardRoot [defaultOpen]="true">
          <a href="#" hamurPreviewCardTrigger>Link</a>
          <ng-template hamurPreviewCardPortal>
            <div hamurPreviewCardPositioner data-testid="positioner">
              <div hamurPreviewCardPopup data-testid="popup">
                <div
                  hamurPreviewCardViewport
                  style="display: flex; flex-direction: column; gap: 10px"
                >
                  <div style="height: 20px"></div>
                  <div style="height: 20px"></div>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    const positioner = screen.getByTestId('positioner')
    // Both children are in the one flex item, so the gap does not count: 40px, not 50px.
    await waitFor(() =>
      expect(positioner.style.getPropertyValue('--positioner-height')).toBe('40px'),
    )
    expect(screen.getByTestId('popup').offsetHeight).toBe(40)
  })
})
