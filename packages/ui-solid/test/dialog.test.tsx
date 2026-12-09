import { createSignal, Errored, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Dialog } from '../src/dialog'
import type { DialogRootActions } from '../src/dialog'

/** Waits for Solid's flush and the frame-deferred work (focus, transitions) that follows it. */
async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const locked = () =>
  document.documentElement.style.overflow === 'hidden' ||
  document.body.style.overflow === 'hidden' ||
  document.documentElement.hasAttribute('data-base-ui-scroll-locked')

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Basic(props: { rootProps?: Record<string, any>; popupProps?: Record<string, any> }) {
  return (
    <Dialog.Root {...props.rootProps}>
      <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop data-testid="backdrop" />
        <Dialog.Viewport data-testid="viewport">
          <Dialog.Popup data-testid="popup" {...props.popupProps}>
            <Dialog.Title data-testid="title">Title</Dialog.Title>
            <Dialog.Description data-testid="description">Description</Dialog.Description>
            <input data-testid="input" />
            <Dialog.Close data-testid="close">Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

describe('Solid Dialog', () => {
  it('opens, labels the popup and closes, returning focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} />)
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)

    trigger.focus()
    trigger.click()
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    await until(() => document.activeElement === byId('close') || document.activeElement === popup)
    expect(popup.contains(document.activeElement)).toBe(true)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    await until(() => document.activeElement === trigger)
    expect(document.activeElement).toBe(trigger)
  })

  it('portals the popup into document.body, outside the component DOM', async () => {
    const { container } = render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(container.contains(popup)).toBe(false)
    expect(popup.closest('[data-base-ui-portal]')!.parentElement).toBe(document.body)
  })

  it('removes the portal node when the dialog unmounts', async () => {
    const { unmount } = render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    expect(document.querySelector('[data-base-ui-portal]')).not.toBe(null)
    unmount()
    await settle()
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)
    expect(document.querySelector('[data-base-ui-focus-guard]')).toBe(null)
  })

  it('renders into the container element', async () => {
    const container = document.createElement('section')
    document.body.append(container)
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal container={container}>
          <Dialog.Popup data-testid="popup">content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('popup') != null)
    expect(container.contains(byId('popup'))).toBe(true)
    container.remove()
  })

  it('closes on Escape', async () => {
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ defaultOpen: true, onOpenChange }} />)
    await until(() => byId('popup') != null)
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    await until(() => byId('popup') == null)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
    expect(byId('popup')).toBe(null)
  })

  it('closes on a press outside, unless pointer dismissal is disabled', async () => {
    const first = render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    first.unmount()
    await settle()

    render(() => <Basic rootProps={{ defaultOpen: true, disablePointerDismissal: true }} />)
    await until(() => byId('popup') != null)
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('does not close on a press inside the popup', async () => {
    render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    byId('input')!.click()
    byId('popup')!.click()
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('follows a controlled open prop and reports the request', async () => {
    const onOpenChange = vi.fn()
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Basic
        rootProps={{
          get open() {
            return open()
          },
          onOpenChange,
        }}
      />
    ))
    await settle()
    expect(byId('popup')).toBe(null)

    byId('trigger')!.click()
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)

    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)

    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('marks the parent popup while a nested dialog is open', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="outer">
            <Dialog.Root>
              <Dialog.Trigger data-testid="nested-trigger">Nested</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup data-testid="inner">inner</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('outer') != null)
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(false)

    byId('nested-trigger')!.click()
    await until(() => byId('inner') != null)
    await until(() => byId('outer')!.hasAttribute('data-nested-dialog-open'))
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(true)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    expect(byId('outer')!.style.getPropertyValue('--nested-dialogs')).toBe('1')
  })

  it('opens from a detached trigger with its payload, and from the handle', async () => {
    const handle = Dialog.createHandle<string>()
    render(() => (
      <>
        <Dialog.Trigger handle={handle} payload="from trigger" data-testid="detached">
          Open
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup">{String(payload)}</Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </>
    ))
    await settle()
    expect(byId('popup')).toBe(null)

    byId('detached')!.click()
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('from trigger')
    expect(byId('detached')!.hasAttribute('data-popup-open')).toBe(true)
    expect(handle.isOpen).toBe(true)

    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)

    handle.openWithPayload('from handle')
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('from handle')
  })

  it('exposes close and unmount through actionsRef', async () => {
    const actionsRef: { current: DialogRootActions | null } = { current: null }
    render(() => <Basic rootProps={{ defaultOpen: true, actionsRef }} />)
    await until(() => byId('popup') != null)
    expect(typeof actionsRef.current?.close).toBe('function')
    actionsRef.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('keeps the portal mounted with keepMounted and hides the closed popup', async () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Portal keepMounted>
          <Dialog.Popup data-testid="popup">content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('popup') != null)
    expect(byId('popup')!.hasAttribute('hidden')).toBe(true)
  })

  it('locks the page scroll while a modal dialog is open and unlocks it on close', async () => {
    render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await until(
      () =>
        document.documentElement.style.overflow === 'hidden' ||
        document.body.style.overflow === 'hidden',
    )
    expect(locked()).toBe(true)
    byId('close')!.click()
    await until(() => byId('popup') == null)
    await until(() => !locked())
    expect(locked()).toBe(false)
  })

  it('throws upstream text when a part is outside its root', () => {
    const { container } = render(() => (
      <Errored fallback={(error) => String((error() as Error).message)}>
        <Dialog.Close />
      </Errored>
    ))
    flush()
    expect(container.textContent).toBe(
      'Base UI: DialogRootContext is missing. Dialog parts must be placed within <Dialog.Root>.',
    )
  })
})
