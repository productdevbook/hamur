import { Dialog } from '@base-ui/react/dialog'
import { expect, it, onTestFinished } from 'vitest'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isScrollLocked } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'
import { perform } from '../neutral/timing'

const { render } = createRenderer()

topLayerConformanceTests({ render, parts: Dialog, name: 'Dialog' })

function Modal() {
  return (
    <Dialog.Root defaultOpen>
      <Dialog.Popup initialFocus={false}>
        <Dialog.Title>Settings</Dialog.Title>
        <Dialog.Close>Close</Dialog.Close>
      </Dialog.Popup>
    </Dialog.Root>
  )
}

it('restores explicit visibility after overlapping dialogs close', async () => {
  const panel = document.body.appendChild(document.createElement('div'))
  onTestFinished(() => panel.remove())
  panel.setAttribute('aria-hidden', 'false')
  const outer = await render(<Modal />)
  await waitFor(() => expect(panel).toHaveAttribute('aria-hidden', 'true'))
  const inner = await render(<Modal />)
  outer.unmount()
  expect(panel).toHaveAttribute('aria-hidden', 'true')
  inner.unmount()
  await waitFor(() => expect(panel).toHaveAttribute('aria-hidden', 'false'))
})

it('locks each document independently when a second modal opens in a frame', async () => {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  onTestFinished(() => frame.remove())
  const doc = frame.contentDocument!
  const container = doc.body.appendChild(doc.createElement('div'))
  const outer = await render(<Modal />)
  await waitFor(() => expect(isScrollLocked()).toBe(true))
  const inner = await render(<Modal />, { container })
  await waitFor(() => expect(isScrollLocked(doc)).toBe(true))

  outer.unmount()
  await waitFor(() => expect(isScrollLocked()).toBe(false))
  expect(isScrollLocked(doc)).toBe(true)
  inner.unmount()
  await waitFor(() => expect(isScrollLocked(doc)).toBe(false))
})

it('hides siblings of a modal inside a shadow root', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  onTestFinished(() => host.remove())
  const shadow = host.attachShadow({ mode: 'open' })
  const sibling = shadow.appendChild(document.createElement('button'))
  const container = shadow.appendChild(document.createElement('div'))
  const modal = await render(<Modal />, { container })
  await waitFor(() => expect(sibling).toHaveAttribute('aria-hidden', 'true'))
  expect(host).not.toHaveAttribute('aria-hidden')
  modal.unmount()
  await waitFor(() => expect(sibling).not.toHaveAttribute('aria-hidden'))
})

it('dismisses only the nested dialog through a decorated backdrop', async () => {
  const { user } = await render(
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Popup>
          <Dialog.Title>Settings</Dialog.Title>
          <Dialog.Root>
            <Dialog.Trigger>Change name</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop forceRender>
                <span>Shade</span>
              </Dialog.Backdrop>
              <Dialog.Popup>
                <Dialog.Title>Edit name</Dialog.Title>
                <Dialog.Close>Cancel</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>,
  )
  await user.click(screen.getByText('Change name'))
  await waitFor(() => expect(screen.getByText('Edit name')).toBeVisible())
  await user.click(screen.getByText('Shade'))
  await waitFor(() => expect(screen.queryByText('Edit name')).toBeNull())
  expect(screen.getByText('Settings')).toBeVisible()
})

it('ignores a stale unmount after reopening before the next manual exit', async () => {
  const actionsRef: { current: Dialog.Root.Actions | null } = { current: null }
  const { user } = await render(
    <Dialog.Root
      defaultOpen
      modal={false}
      actionsRef={actionsRef}
      onOpenChange={(open, details) => {
        if (!open) details.preventUnmountOnClose()
      }}
    >
      <Dialog.Trigger>Open</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup>
          <Dialog.Title>Details</Dialog.Title>
          <Dialog.Close>Close</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>,
  )
  const popup = screen.getByRole('dialog')
  await perform(() => actionsRef.current!.close())
  expect(popup).toHaveAttribute('data-closed')
  await user.click(screen.getByText('Open'))
  expect(popup).toHaveAttribute('data-open')
  await perform(() => actionsRef.current!.unmount())
  expect(popup).toHaveAttribute('data-open')
  await perform(() => actionsRef.current!.close())
  expect(popup).toBeInTheDocument()
  expect(popup).toHaveAttribute('data-closed')
  await perform(() => actionsRef.current!.unmount())
  await waitFor(() => expect(popup).not.toBeInTheDocument())
})
