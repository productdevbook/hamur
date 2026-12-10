import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { Toast } from '@base-ui/react/toast'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { POPOVER_RESET } from '../../portalRemoved.mts'

const { render } = createRenderer()

const CLIP = { overflow: 'hidden', transform: 'translateX(0)', width: 60, height: 24 }
const VIEWPORT = { position: 'fixed', top: 0, left: 0, width: 200 }
const COVER = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }
const POPUP = { position: 'fixed', top: 0, left: 0, width: 300, height: 200 }

const byTestId = (id: string) => screen.getByTestId(id)
const isOpen = (element: Element) => element.matches(':popover-open')

function atCenter(element: Element) {
  const box = element.getBoundingClientRect()
  return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
}

function Toasts(props: { popover?: boolean }) {
  return Toast.useToastManager().toasts.map((toast: any) => (
    <Toast.Root key={toast.id} toast={toast} data-testid="toast" style={{ height: 60 }}>
      <Toast.Title />
      <Toast.Close data-testid="close">Close</Toast.Close>
      {props.popover && (
        <Popover.Root open>
          <Popover.Trigger>More</Popover.Trigger>
          <Popover.Positioner data-testid="positioner" side="bottom" sideOffset={-40}>
            <Popover.Popup
              data-testid="popover"
              style={{ width: 150, height: 40 }}
              initialFocus={false}
            >
              More
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Root>
      )}
    </Toast.Root>
  ))
}

function Scene(props: {
  manager: ReturnType<typeof Toast.createToastManager>
  portal?: boolean
  popover?: boolean
  dialog?: { open: boolean; modal?: boolean }
}) {
  const viewport = (
    <Toast.Viewport data-testid="viewport" style={VIEWPORT}>
      <Toasts popover={props.popover} />
    </Toast.Viewport>
  )
  return (
    <div>
      <input data-testid="before" />
      <div data-testid="clip" style={CLIP}>
        <Toast.Provider toastManager={props.manager} timeout={0}>
          {props.portal ? <Toast.Portal>{viewport}</Toast.Portal> : viewport}
        </Toast.Provider>
      </div>
      {props.dialog && (
        <Dialog.Root open={props.dialog.open} modal={props.dialog.modal ?? true}>
          <Dialog.Backdrop data-testid="backdrop" style={COVER} />
          <Dialog.Popup data-testid="popup" style={POPUP} initialFocus={false}>
            Dialog
          </Dialog.Popup>
        </Dialog.Root>
      )}
    </div>
  )
}

describe.skipIf(isJSDOM)('<Toast.Viewport /> in the top layer', () => {
  let style: HTMLStyleElement

  beforeEach(() => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = true
    style = document.createElement('style')
    style.textContent = POPOVER_RESET
    document.head.append(style)
  })

  afterEach(() => {
    style.remove()
  })

  it('joins the top layer while it holds a toast, in place, and leaves it after the last one', async () => {
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} />)
    const viewport = byTestId('viewport')
    expect(viewport).not.toHaveAttribute('popover')
    expect(viewport).toBeVisible()

    let id = ''
    await act(async () => {
      id = manager.add({ title: 'Saved' })
    })

    await waitFor(() => {
      expect(isOpen(viewport)).toBe(true)
    })
    expect(viewport).toHaveAttribute('popover', 'manual')
    expect(byTestId('clip').contains(viewport)).toBe(true)
    const toast = byTestId('toast')
    await waitFor(() => {
      expect(toast.contains(atCenter(toast))).toBe(true)
    })

    await act(async () => {
      manager.close(id)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('toast')).toBe(null)
    })
    expect(isOpen(viewport)).toBe(false)
    expect(viewport).not.toHaveAttribute('popover')
    expect(viewport).toBeVisible()
  })

  it('stays out of the top layer with its Portal', async () => {
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} portal />)

    await act(async () => {
      manager.add({ title: 'Saved' })
    })

    await screen.findByTestId('toast')
    expect(byTestId('viewport')).not.toHaveAttribute('popover')
    expect(byTestId('clip').contains(byTestId('viewport'))).toBe(false)
  })

  it('is shown again above a modal Dialog that opens after it, outside its aria-hidden marker', async () => {
    const manager = Toast.createToastManager()
    const { setProps } = await render(<Scene manager={manager} dialog={{ open: false }} />)
    await act(async () => {
      manager.add({ title: 'Saved' })
    })
    const toast = await screen.findByTestId('toast')
    await waitFor(() => {
      expect(isOpen(byTestId('viewport'))).toBe(true)
    })

    await setProps({ dialog: { open: true } })

    await waitFor(() => {
      expect(isOpen(byTestId('popup'))).toBe(true)
    })
    await waitFor(() => {
      expect(byTestId('before')).toHaveAttribute('aria-hidden', 'true')
    })
    expect(isOpen(byTestId('backdrop'))).toBe(true)
    expect(toast.contains(atCenter(toast))).toBe(true)
    expect(byTestId('viewport').closest('[aria-hidden="true"]')).toBe(null)
  })

  it('keeps a popup opened in place from a toast above it', async () => {
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} popover />)

    await act(async () => {
      manager.add({ title: 'Saved' })
    })

    const popover = await screen.findByTestId('popover')
    await waitFor(() => {
      expect(isOpen(byTestId('positioner'))).toBe(true)
    })
    expect(isOpen(byTestId('viewport'))).toBe(true)
    await waitFor(() => {
      expect(popover.contains(atCenter(popover))).toBe(true)
    })
  })

  it('keeps the focus in a toast through the re-show', async () => {
    const manager = Toast.createToastManager()
    const { setProps } = await render(
      <Scene manager={manager} dialog={{ open: false, modal: false }} />,
    )
    await act(async () => {
      manager.add({ title: 'Saved' })
    })
    const toast = await screen.findByTestId('toast')
    await waitFor(() => {
      expect(isOpen(byTestId('viewport'))).toBe(true)
    })
    await act(async () => byTestId('close').focus())
    expect(byTestId('close')).toHaveFocus()

    await setProps({ dialog: { open: true, modal: false } })

    await waitFor(() => {
      expect(isOpen(byTestId('popup'))).toBe(true)
    })
    expect(toast.contains(atCenter(toast))).toBe(true)
    expect(byTestId('close')).toHaveFocus()
  })
})

describe('<Toast.Viewport /> without showPopover', () => {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover')

  beforeEach(() => {
    delete (HTMLElement.prototype as any).showPopover
  })

  afterEach(() => {
    if (original) Object.defineProperty(HTMLElement.prototype, 'showPopover', original)
  })

  it('stays in place, with no popover attribute', async () => {
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} />)

    await act(async () => {
      manager.add({ title: 'Saved' })
    })

    await screen.findByTestId('toast')
    expect(byTestId('viewport')).not.toHaveAttribute('popover')
    expect(byTestId('clip').contains(byTestId('viewport'))).toBe(true)
  })
})
