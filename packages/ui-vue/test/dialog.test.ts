import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, shallowRef } from 'vue'
import { fireEvent, screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { AlertDialog } from '../src/alert-dialog'
import { Dialog } from '../src/dialog'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(render: () => any) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
}

const parts = (extra = {}) =>
  h(Dialog.Root, extra, () => [
    h(Dialog.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    h(Dialog.Portal, null, () => [
      h(Dialog.Backdrop, { 'data-testid': 'backdrop' }),
      h(Dialog.Popup, { 'data-testid': 'popup' }, () => [
        h(Dialog.Title, null, () => 'Title'),
        h(Dialog.Description, null, () => 'Description'),
        h(Dialog.Close, { 'data-testid': 'close' }, () => 'Close'),
      ]),
    ]),
  ])

describe('Vue AlertDialog.Root', () => {
  it('declares no modal or disablePointerDismissal prop and renders an alertdialog', async () => {
    expect(Dialog.Root.props).toHaveProperty('modal')
    expect(Dialog.Root.props).toHaveProperty('disablePointerDismissal')
    expect(AlertDialog.Root.props).not.toHaveProperty('modal')
    expect(AlertDialog.Root.props).not.toHaveProperty('disablePointerDismissal')

    const onOpenChange = vi.fn()
    mount(() =>
      h(AlertDialog.Root, { defaultOpen: true, onOpenChange }, () =>
        h(AlertDialog.Portal, null, () => h(AlertDialog.Popup, { 'data-testid': 'popup' })),
      ),
    )
    const popup = await screen.findByTestId('popup')
    expect(popup).toHaveAttribute('role', 'alertdialog')
    fireEvent.keyDown(popup, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
  })
})

describe('Vue Dialog', () => {
  it('opens, labels the popup, and closes returning focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    mount(() => parts({ onOpenChange }))
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBe(null)

    trigger.focus()
    fireEvent.click(trigger)
    const popup = await screen.findByTestId('popup')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByText('Title').id)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await waitFor(() => expect(screen.getByTestId('close')).toHaveFocus())

    fireEvent.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes on Escape', async () => {
    mount(() => parts({ defaultOpen: true }))
    const popup = await screen.findByTestId('popup')
    await nextTick()
    fireEvent.keyDown(popup, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('does not close when the change is canceled', async () => {
    mount(() => parts({ defaultOpen: true, onOpenChange: (_: boolean, d: any) => d.cancel() }))
    const popup = await screen.findByTestId('popup')
    fireEvent.keyDown(popup, { key: 'Escape' })
    await nextTick()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('follows a controlled open prop', async () => {
    const open = shallowRef(false)
    mount(() => parts({ open: open.value }))
    fireEvent.click(screen.getByTestId('trigger'))
    await nextTick()
    expect(screen.queryByTestId('popup')).toBe(null)
    open.value = true
    expect(await screen.findByTestId('popup')).toBeInTheDocument()
    open.value = false
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens from a detached trigger with its payload', async () => {
    const handle = Dialog.createHandle<string>()
    mount(() => [
      h(Dialog.Trigger, { handle, payload: 'one', 'data-testid': 'detached' }, () => 'Open'),
      h(
        Dialog.Root,
        { handle },
        {
          default: ({ payload }: { payload: string }) =>
            h(Dialog.Portal, null, () =>
              h(Dialog.Popup, { 'data-testid': 'popup' }, () => payload),
            ),
        },
      ),
    ])
    await nextTick()
    fireEvent.click(screen.getByTestId('detached'))
    expect(await screen.findByTestId('popup')).toHaveTextContent('one')
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })
})

describe('Vue Dialog markup parity with upstream', () => {
  const guards = (root: ParentNode) =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-base-ui-focus-guard]'))

  it('gives every focus guard its size and position as inline style', async () => {
    mount(() => parts({ defaultOpen: true, modal: false }))
    await screen.findByTestId('popup')
    const all = guards(document.body)
    // Two inside guards in the portal and two outside guards next to its owner.
    expect(all).toHaveLength(4)
    for (const guard of all) {
      // Vue drops unitless numbers from a style object, so the size would be missing.
      expect(guard.style.width).toBe('1px')
      expect(guard.style.height).toBe('1px')
      expect(guard.style.top).toBe('-1px')
    }
  })

  it('places the guards and the owner after a portal into their own parent, marked inert', async () => {
    const container = { current: null as HTMLElement | null }
    const open = shallowRef(false)
    mount(() =>
      h(
        Dialog.Root,
        { modal: false, open: open.value, onOpenChange: (value: boolean) => (open.value = value) },
        () => [
          h('div', { id: 'declared-in', ref: (el: any) => (container.current = el) }, [
            h(Dialog.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
            h(Dialog.Portal, { container }, () =>
              h(Dialog.Popup, { 'data-testid': 'popup' }, () =>
                h(Dialog.Close, null, () => 'Close'),
              ),
            ),
          ]),
        ],
      ),
    )
    const parent = document.getElementById('declared-in')!

    // Opening again inserts new guards, which must end up after the portal node again.
    for (const round of [1, 2]) {
      open.value = true
      await screen.findByTestId('popup')
      const portal = parent.querySelector('[data-base-ui-portal]')!
      const siblings = Array.from(parent.children)
      const after = siblings.slice(siblings.indexOf(portal) + 1)
      expect(
        after.map((el) => el.getAttribute('data-type') ?? el.getAttribute('aria-owns')),
      ).toEqual(['outside', portal.id, 'outside'])
      // Upstream marks them in a passive effect, after they render.
      for (const element of after) {
        await waitFor(() => expect(element).toHaveAttribute('data-base-ui-inert'))
      }
      if (round === 1) {
        open.value = false
        await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
        expect(parent.querySelector('[data-base-ui-focus-guard]')).toBe(null)
        expect(parent.querySelector('[aria-owns]')).toBe(null)
      }
    }
  })
})
