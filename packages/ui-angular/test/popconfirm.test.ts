import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Popconfirm, createPopconfirmHandle } from '../src/popconfirm'
import type { PopconfirmConfirmDetails, PopconfirmOpenChangeEvent } from '../src/popconfirm'
import * as entry from '../src/popconfirm'
import { flush, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <button data-testid="before">Before</button>
  <ng-container hamurPopconfirmRoot [defaultOpen]="defaultOpen" [onConfirm]="onConfirm"
    (openChange)="onOpenChange($event)">
    <button hamurPopconfirmTrigger data-testid="trigger">Delete</button>
    <ng-template hamurPopconfirmPortal>
      <div hamurPopconfirmPositioner data-testid="positioner">
        <div hamurPopconfirmPopup data-testid="popup" [initialFocus]="initialFocus">
          <input data-testid="field" aria-label="Reason" />
          <h2 hamurPopconfirmTitle data-testid="title">Delete this row?</h2>
          <p hamurPopconfirmDescription>It cannot be restored.</p>
          <button hamurPopconfirmCancel data-testid="cancel">Cancel</button>
          <button hamurPopconfirmConfirm data-testid="confirm">Delete</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(
  options: {
    defaultOpen?: boolean
    onConfirm?: (details: PopconfirmConfirmDetails) => unknown
    initialFocus?: (type: string) => HTMLElement | boolean | null
  } = {},
) {
  const onOpenChange = vi.fn()
  @Component({ imports: [Popconfirm], template: TEMPLATE })
  class Host {
    defaultOpen = options.defaultOpen ?? false
    onConfirm = options.onConfirm
    initialFocus = options.initialFocus
    onOpenChange = (event: PopconfirmOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onOpenChange }
}

const popup = () => screen.getByTestId('popup')

describe('Popconfirm smoke', () => {
  it('opens as an alertdialog on Cancel and closes on Cancel with the cancel-press reason', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBe(null)
    await user.click(trigger)
    await waitFor(() => expect(popup()).toBeVisible())
    expect(popup()).toHaveAttribute('role', 'alertdialog')
    expect(popup()).not.toHaveAttribute('aria-modal')
    expect(popup()).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id)
    expect(document.querySelector('[hamurPopconfirmPopup], [hamurPopconfirmCancel]')).toBe(null)
    await waitFor(() => expect(screen.getByTestId('cancel')).toHaveFocus())
    await user.click(screen.getByTestId('cancel'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'cancel-press' }),
    )
  })

  it('calls the onConfirm input with the details and closes with the confirm-press reason', async () => {
    const onConfirm = vi.fn()
    const { Host, onOpenChange } = create({ onConfirm })
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(popup()).toBeVisible())
    await user.click(screen.getByTestId('confirm'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onConfirm.mock.calls[0]![0]).toEqual(
      expect.objectContaining({ event: expect.any(Event), signal: expect.any(AbortSignal) }),
    )
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'confirm-press' }),
    )
  })

  it('stays open and pending while the promise of onConfirm is unsettled, then closes', async () => {
    let settle!: () => void
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve
        }),
    )
    const { Host } = create({ onConfirm })
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(popup()).toBeVisible())
    await user.click(screen.getByTestId('confirm'))
    await waitFor(() => expect(screen.getByTestId('confirm')).toHaveAttribute('data-pending'))
    expect(popup()).toHaveAttribute('data-pending')
    expect(screen.getByTestId('cancel')).toHaveAttribute('data-pending')
    expect(popup()).toBeVisible()
    settle()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('calls an initialFocus function once and focuses the element it returns', async () => {
    const initialFocus = vi.fn((_type: string) => screen.getByTestId('field'))
    const { Host } = create({ initialFocus })
    const { user, unmount } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('field')).toHaveFocus())
    await flush()
    await flush()
    expect(initialFocus).toHaveBeenCalledTimes(1)
    expect(initialFocus).toHaveBeenCalledWith('mouse')
    unmount()
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(initialFocus.mock.calls.length).toBe(1)
  })

  it('passes keyboard to an initialFocus function when opened with the keyboard', async () => {
    const initialFocus = vi.fn((_type: string) => screen.getByTestId('field'))
    const { Host } = create({ initialFocus })
    const { user } = await render(Host)
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('field')).toHaveFocus())
    expect(initialFocus).toHaveBeenCalledWith('keyboard')
  })

  it('opens from a detached trigger with a handle', async () => {
    const handle = createPopconfirmHandle()
    @Component({
      imports: [Popconfirm],
      template: `
        <button hamurPopconfirmTrigger [handle]="handle" data-testid="trigger">Delete</button>
        <ng-container hamurPopconfirmRoot [handle]="handle">
          <ng-template hamurPopconfirmPortal>
            <div hamurPopconfirmPositioner>
              <div hamurPopconfirmPopup data-testid="popup">
                <h2 hamurPopconfirmTitle>Delete?</h2>
                <button hamurPopconfirmCancel>Cancel</button>
                <button hamurPopconfirmConfirm>Delete</button>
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
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(popup()).toBeVisible())
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('exports no Viewport, Backdrop or Close', () => {
    const names = Object.keys(entry)
    expect(names.filter((name) => /Viewport|Backdrop|Close$/.test(name))).toEqual([])
    expect(Popconfirm).toHaveLength(10)
  })
})
