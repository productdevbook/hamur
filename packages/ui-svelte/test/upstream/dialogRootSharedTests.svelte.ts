import { describe, expect, it, vi } from 'vitest'
import { REASONS } from '@hamur/ui-core'
import { Dialog } from '../../src/dialog'
import { act, h, render, screen, waitFor } from './helpers'

/**
 * Svelte port of tests/ui-upstream/react/test/dialogRootSharedTests.tsx.
 * Root behavior that Dialog and AlertDialog share. AlertDialog is not ported yet, so the suite is
 * only run for Dialog.
 */
export interface DialogRootSharedTestsConfig {
  parts: typeof Dialog
  popupRole: 'dialog' | 'alertdialog'
}

export function dialogRootSharedTests(config: DialogRootSharedTestsConfig) {
  const { parts, popupRole } = config
  const { Root, Trigger, Portal, Popup, Close, createHandle } = parts

  const queryPopup = () => screen.queryByRole(popupRole)

  describe('Dialog root shared behavior', () => {
    describe('prop: onOpenChange', () => {
      it('reports the trigger and reason when opened by a trigger and closed by a close button', async () => {
        const handleOpenChange = vi.fn()

        const { user } = await render(() =>
          h(Root, { onOpenChange: handleOpenChange }, () => [
            h(Trigger, null, () => 'Open'),
            h(Portal, null, () => h(Popup, null, () => h(Close, null, () => 'Close'))),
          ]),
        )

        const trigger = screen.getByRole('button', { name: 'Open' })
        await user.click(trigger)

        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          1,
          true,
          expect.objectContaining({ reason: REASONS.triggerPress, trigger }),
        )

        await user.click(screen.getByRole('button', { name: 'Close' }))

        expect(handleOpenChange).toHaveBeenCalledTimes(2)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          2,
          false,
          expect.objectContaining({ reason: REASONS.closePress, trigger }),
        )
      })

      it('reports the trigger the popup was opened from for an Escape close', async () => {
        const handleOpenChange = vi.fn()

        const { user } = await render(() =>
          h(Root, { onOpenChange: handleOpenChange }, () => [
            h(Trigger, null, () => 'Open A'),
            h(Trigger, null, () => 'Open B'),
            h(Portal, null, () => h(Popup)),
          ]),
        )

        const triggerB = screen.getByRole('button', { name: 'Open B' })
        await user.click(triggerB)
        expect(queryPopup()).not.toBe(null)
        await user.keyboard('[Escape]')

        expect(handleOpenChange).toHaveBeenCalledTimes(2)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          2,
          false,
          expect.objectContaining({ reason: REASONS.escapeKey, trigger: triggerB }),
        )
      })
    })

    describe('prop: actionsRef', () => {
      it('unmounts the popup when the `unmount` method is called', async () => {
        const actionsRef = { current: null as { unmount(): void; close(): void } | null }

        const { user } = await render(() =>
          h(
            Root,
            {
              actionsRef,
              onOpenChange: (open: boolean, details: any) => {
                if (!open) {
                  details.preventUnmountOnClose()
                }
              },
            },
            () => [h(Trigger, null, () => 'Open'), h(Portal, null, () => h(Popup))],
          ),
        )

        const trigger = screen.getByRole('button', { name: 'Open' })
        await user.click(trigger)
        expect(await screen.findByRole(popupRole)).toBeVisible()

        await user.click(trigger)
        await waitFor(() => {
          expect(trigger).toHaveAttribute('aria-expanded', 'false')
        })
        expect(screen.getByRole(popupRole, { hidden: true })).toHaveAttribute('data-closed')

        await act(async () => actionsRef.current?.unmount())

        await waitFor(() => {
          expect(screen.queryByRole(popupRole, { hidden: true })).toBe(null)
        })
      })

      it('clears manual unmount state after the `unmount` method is called', async () => {
        const actionsRef = { current: null as { unmount(): void; close(): void } | null }
        let shouldPreventUnmount = true

        const { user } = await render(() =>
          h(
            Root,
            {
              actionsRef,
              onOpenChange: (open: boolean, details: any) => {
                if (!open && shouldPreventUnmount) {
                  shouldPreventUnmount = false
                  details.preventUnmountOnClose()
                }
              },
            },
            () => [
              h(Trigger, null, () => 'Open'),
              h(Portal, null, () => h(Popup, null, () => h(Close, null, () => 'Close'))),
            ],
          ),
        )

        const trigger = screen.getByRole('button', { name: 'Open' })
        await user.click(trigger)
        expect(await screen.findByRole(popupRole)).toBeVisible()

        await user.click(screen.getByRole('button', { name: 'Close' }))
        await waitFor(() => {
          expect(trigger).toHaveAttribute('aria-expanded', 'false')
        })
        expect(screen.getByRole(popupRole, { hidden: true })).toHaveAttribute('data-closed')

        await act(async () => actionsRef.current?.unmount())
        await waitFor(() => {
          expect(screen.queryByRole(popupRole, { hidden: true })).toBe(null)
        })

        // The next close unmounts on its own again.
        await user.click(trigger)
        expect(await screen.findByRole(popupRole)).toBeVisible()

        await user.click(screen.getByRole('button', { name: 'Close' }))
        await waitFor(() => {
          expect(screen.queryByRole(popupRole, { hidden: true })).toBe(null)
        })
      })

      it('closes the popup when the `close` method is called', async () => {
        const actionsRef = { current: null as { unmount(): void; close(): void } | null }
        const handleOpenChange = vi.fn()

        await render(() =>
          h(Root, { defaultOpen: true, actionsRef, onOpenChange: handleOpenChange }, () =>
            h(Portal, null, () => h(Popup)),
          ),
        )

        expect(screen.getByRole(popupRole)).toBeVisible()

        await act(async () => actionsRef.current?.close())

        await waitFor(() => {
          expect(queryPopup()).toBe(null)
        })
        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          1,
          false,
          expect.objectContaining({ reason: REASONS.imperativeAction }),
        )
      })
    })

    describe('imperative actions on the handle', () => {
      it('opens with a payload set programmatically', async () => {
        const handle = createHandle<number>()
        await render(() =>
          h('div', null, [
            h(Trigger, { handle, id: 'trigger-1', payload: 1 }, () => 'Trigger 1'),
            h(Trigger, { handle, id: 'trigger-2', payload: 2 }, () => 'Trigger 2'),
            // A function-valued `children` prop is rendered as a snippet called with `{ payload }`.
            h(Root, {
              handle,
              children: ({ payload }: { payload: number | undefined }) =>
                h(Portal, null, () =>
                  h(Popup, { 'data-testid': 'content' }, () => `${payload ?? ''}`),
                ),
            }),
          ]),
        )

        const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
        const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
        expect(queryPopup()).toBe(null)

        await act(() => handle.openWithPayload(8))
        await waitFor(() => {
          expect(queryPopup()).not.toBe(null)
        })

        expect(screen.getByTestId('content')).toHaveTextContent('8')
        expect(trigger1).toHaveAttribute('aria-expanded', 'false')
        expect(trigger2).toHaveAttribute('aria-expanded', 'false')

        await act(() => handle.close())
        await waitFor(() => {
          expect(queryPopup()).toBe(null)
        })
      })
    })
  })
}
