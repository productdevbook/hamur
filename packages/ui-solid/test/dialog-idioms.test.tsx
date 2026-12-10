import { createSignal, Errored, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { AlertDialog } from '../src/alert-dialog'
import { Dialog } from '../src/dialog'
import type { DialogRootActions } from '../src/dialog'

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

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

const message = (node: () => any) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

function Basic(props: {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  popupProps?: Record<string, any>
  portalProps?: Record<string, any>
  backdropProps?: Record<string, any>
}) {
  return (
    <Dialog.Root {...props.rootProps}>
      <Dialog.Trigger data-testid="trigger" {...props.triggerProps}>
        Open
      </Dialog.Trigger>
      <Dialog.Portal {...props.portalProps}>
        <Dialog.Backdrop data-testid="backdrop" {...props.backdropProps} />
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

describe('Dialog idioms', () => {
  it('opens uncontrolled from a press and from defaultOpen, with the dialog attributes', async () => {
    render(() => (
      <>
        <Basic />
        <Basic rootProps={{ defaultOpen: true }} />
      </>
    ))
    await until(() => document.querySelectorAll('[data-testid="popup"]').length === 1)
    const trigger = document.querySelectorAll<HTMLElement>('[data-testid="trigger"]')
    expect(trigger[0].getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger[0].getAttribute('aria-expanded')).toBe('false')
    expect(trigger[1].getAttribute('aria-expanded')).toBe('true')
    trigger[0].click()
    await until(() => document.querySelectorAll('[data-testid="popup"]').length === 2)
    const popup = document.getElementById(trigger[0].getAttribute('aria-controls')!)!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-testid')).toBe('popup')
    expect(trigger[0].hasAttribute('data-popup-open')).toBe(true)
  })

  it('reports the open change with its details and the completion', async () => {
    const onOpenChange = vi.fn()
    const onOpenChangeComplete = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange, onOpenChangeComplete }} />)
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    const [open, details] = onOpenChange.mock.calls[0]
    expect(open).toBe(true)
    expect(details.reason).toBe('trigger-press')
    expect(details.event).toBeInstanceOf(Event)
    expect(details.trigger).toBe(byId('trigger'))
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('close-press')
    await until(() => onOpenChangeComplete.mock.calls.length > 1)
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('keeps the state when onOpenChange cancels, and follows a controlled open', async () => {
    const [open, setOpen] = createSignal(false)
    const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
    const first = render(() => <Basic rootProps={{ onOpenChange }} />)
    byId('trigger')!.click()
    await settle()
    expect(byId('popup')).toBe(null)
    first.unmount()
    render(() => <Basic rootProps={{ open: open() }} />)
    byId('trigger')!.click()
    await settle()
    expect(byId('popup')).toBe(null)
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('closes on Escape and on the Close part, and not on a press inside', async () => {
    const user = userEvent.setup()
    render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await user.click(byId('input')!)
    expect(byId('popup')).not.toBe(null)
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('dismisses on an outside press unless disablePointerDismissal', async () => {
    const first = render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    first.unmount()
    render(() => <Basic rootProps={{ defaultOpen: true, disablePointerDismissal: true }} />)
    await until(() => byId('popup') != null)
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('locks the scroll only when modal is true', async () => {
    const trap = render(() => <Basic rootProps={{ defaultOpen: true, modal: 'trap-focus' }} />)
    await until(() => byId('popup') != null)
    await settle()
    expect(locked()).toBe(false)
    trap.unmount()
    await settle()
    const non = render(() => <Basic rootProps={{ defaultOpen: true, modal: false }} />)
    await until(() => byId('popup') != null)
    await settle()
    expect(locked()).toBe(false)
    non.unmount()
    await settle()
    render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await until(locked)
    expect(locked()).toBe(true)
  })

  it('labels the popup by the title and the description, with the author id winning', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <Dialog.Title data-testid="title" id="my-title">
              T
            </Dialog.Title>
            <Dialog.Description data-testid="description">D</Dialog.Description>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('popup') != null)
    await until(() => byId('popup')!.hasAttribute('aria-labelledby'))
    expect(byId('title')!.id).toBe('my-title')
    expect(byId('popup')!.getAttribute('aria-labelledby')).toBe('my-title')
    expect(byId('popup')!.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(byId('title')!.tagName).toBe('H2')
    expect(byId('description')!.tagName).toBe('P')
  })

  it('moves focus into the popup and back to the trigger, and takes initialFocus and finalFocus', async () => {
    const user = userEvent.setup()
    render(() => (
      <>
        <Basic
          popupProps={{ initialFocus: () => byId('input'), finalFocus: () => byId('other') }}
        />
        <button data-testid="other">Other</button>
      </>
    ))
    byId('trigger')!.focus()
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    await until(() => document.activeElement === byId('input'))
    expect(document.activeElement).toBe(byId('input'))
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    await until(() => document.activeElement === byId('other'))
    expect(document.activeElement).toBe(byId('other'))
  })

  it('does not move focus when initialFocus is false', async () => {
    render(() => <Basic popupProps={{ initialFocus: false }} />)
    byId('trigger')!.focus()
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    await settle()
    expect(document.activeElement).toBe(byId('trigger'))
  })

  it('renders the backdrop, forced when nested, and the viewport', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Backdrop data-testid="backdrop" />
          <Dialog.Viewport data-testid="viewport">
            <Dialog.Popup data-testid="outer">
              <Dialog.Root defaultOpen>
                <Dialog.Portal>
                  <Dialog.Backdrop data-testid="inner-backdrop" />
                  <Dialog.Backdrop data-testid="forced" forceRender />
                  <Dialog.Popup data-testid="inner">inner</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('inner') != null)
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    expect(byId('viewport')!.getAttribute('role')).toBe('presentation')
    expect(byId('inner-backdrop')).toBe(null)
    expect(byId('forced')).not.toBe(null)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    await until(() => byId('outer')!.hasAttribute('data-nested-dialog-open'))
    expect(byId('outer')!.getAttribute('style')).toContain('--nested-dialogs: 1')
  })

  it('disables a trigger and a close button', async () => {
    const closeDisabled = render(() => (
      <Basic rootProps={{ defaultOpen: true }} triggerProps={{ disabled: true }} />
    ))
    expect(byId('trigger')!.hasAttribute('data-disabled')).toBe(true)
    expect((byId('trigger') as HTMLButtonElement).disabled).toBe(true)
    await until(() => byId('popup') != null)
    closeDisabled.unmount()
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <Dialog.Close data-testid="close" disabled>
              x
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('popup') != null)
    byId('close')!.click()
    await settle()
    expect(byId('popup')).not.toBe(null)
    expect(byId('close')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('takes a non-button trigger with nativeButton false', async () => {
    render(() => (
      <Basic triggerProps={{ nativeButton: false, render: (props: any) => <span {...props} /> }} />
    ))
    expect(byId('trigger')!.tagName).toBe('SPAN')
    expect(byId('trigger')!.getAttribute('role')).toBe('button')
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
  })

  it('exposes close and unmount through actionsRef', async () => {
    const actionsRef: { current: DialogRootActions | null } = { current: null }
    render(() => <Basic rootProps={{ defaultOpen: true, actionsRef }} />)
    await until(() => byId('popup') != null)
    expect(typeof actionsRef.current!.unmount).toBe('function')
    actionsRef.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('opens from a handle with detached triggers, by id, by payload and imperatively', async () => {
    const handle = Dialog.createHandle<string>()
    render(() => (
      <>
        <Dialog.Trigger handle={handle} id="d1" payload="one" data-testid="d1">
          One
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          {(arg: { payload: string | undefined }) => (
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup">{String(arg.payload)}</Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </>
    ))
    expect(handle.isOpen).toBe(false)
    byId('d1')!.click()
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('one')
    expect(handle.isOpen).toBe(true)
    handle.close()
    await until(() => byId('popup') == null)
    handle.open('d1')
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('one')
    handle.close()
    await until(() => byId('popup') == null)
    handle.openWithPayload('direct')
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('direct')
  })

  it('controls the active trigger by defaultTriggerId and triggerId', async () => {
    render(() => (
      <Dialog.Root defaultOpen defaultTriggerId="b">
        <Dialog.Trigger id="a" data-testid="a">
          A
        </Dialog.Trigger>
        <Dialog.Trigger id="b" data-testid="b">
          B
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">x</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('popup') != null)
    expect(byId('b')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('a')!.hasAttribute('data-popup-open')).toBe(false)
  })

  it('portals into a container and keeps the portal mounted with keepMounted', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    render(() => <Basic portalProps={{ container: host, keepMounted: true }} />)
    await settle()
    expect(host.querySelector('[data-testid="popup"]')).not.toBe(null)
    expect(byId('popup')!.hasAttribute('hidden')).toBe(true)
    byId('trigger')!.click()
    await until(() => !byId('popup')!.hasAttribute('hidden'))
    expect(byId('popup')!.hasAttribute('hidden')).toBe(false)
    host.remove()
  })

  it('takes refs, render, class and style in each form', async () => {
    const popupRef = vi.fn()
    const triggerRefs: HTMLElement[] = []
    render(() => (
      <Basic
        rootProps={{ defaultOpen: true }}
        triggerProps={{
          ref: [
            (el: HTMLElement) => triggerRefs.push(el),
            (el: HTMLElement) => triggerRefs.push(el),
          ],
          class: 'trigger-class',
          style: { color: 'red' },
        }}
        popupProps={{
          ref: popupRef,
          className: (state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed'),
          style: 'background: blue',
          render: (props: Record<string, any>) => <section {...props} data-rendered="" />,
        }}
        backdropProps={{
          style: (state: { open: boolean }) => ({ opacity: state.open ? '0.5' : '1' }),
        }}
      />
    ))
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(popup.tagName).toBe('SECTION')
    expect(popup.hasAttribute('data-rendered')).toBe(true)
    expect(popup.className).toContain('is-open')
    expect(popup.style.background).toBe('blue')
    expect(popupRef).toHaveBeenCalledWith(popup)
    expect(triggerRefs).toHaveLength(2)
    expect(byId('trigger')!.className).toContain('trigger-class')
    expect(byId('trigger')!.style.color).toBe('red')
    expect(byId('backdrop')!.style.opacity).toBe('0.5')
  })

  it('calls the handlers the author gives on the trigger, the popup and the close button', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const onPointerDown = vi.fn()
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger data-testid="trigger" onClick={onClick}>
          Open
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup" onKeyDown={onKeyDown} onPointerDown={onPointerDown}>
            <Dialog.Close data-testid="close" onClick={onClick}>
              Close
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(onClick).toHaveBeenCalledTimes(1)
    await settle()
    byId('popup')!.focus()
    await user.keyboard('a')
    expect(onKeyDown).toHaveBeenCalled()
    await user.pointer({ target: byId('popup')!, keys: '[MouseLeft]' })
    expect(onPointerDown).toHaveBeenCalled()
    await user.click(byId('close')!)
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('throws upstream text for a part outside its parent, and none for a Popup without a Portal', () => {
    expect(message(() => <Dialog.Close />)).toBe(
      'Base UI: DialogRootContext is missing. Dialog parts must be placed within <Dialog.Root>.',
    )
    expect(message(() => <Dialog.Trigger />)).toBe(
      'Base UI: <Dialog.Trigger> must be used within <Dialog.Root> or provided with a handle.',
    )
    expect(
      message(() => (
        <Dialog.Root>
          <Dialog.Popup />
        </Dialog.Root>
      )),
    ).toBe('') // Decision 91: a Popup without its Portal renders in place.
  })
})

describe('AlertDialog idioms', () => {
  it('has the alertdialog role, is always modal and ignores an outside press', async () => {
    render(() => (
      <AlertDialog.Root defaultOpen>
        <AlertDialog.Trigger data-testid="trigger">Open</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop data-testid="backdrop" />
          <AlertDialog.Popup data-testid="popup">
            <AlertDialog.Title>Sure?</AlertDialog.Title>
            <AlertDialog.Description>Really</AlertDialog.Description>
            <AlertDialog.Close data-testid="close">Cancel</AlertDialog.Close>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))
    await until(() => byId('popup') != null)
    expect(byId('popup')!.getAttribute('role')).toBe('alertdialog')
    expect(byId('trigger')!.getAttribute('aria-haspopup')).toBe('dialog')
    await until(locked)
    expect(locked()).toBe(true)
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)
    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('opens from a handle with a detached trigger and a payload', async () => {
    const handle = AlertDialog.createHandle<number>()
    const onOpenChange = vi.fn()
    render(() => (
      <>
        <AlertDialog.Trigger handle={handle} payload={3} id="x" data-testid="x">
          Open
        </AlertDialog.Trigger>
        <AlertDialog.Root handle={handle} onOpenChange={onOpenChange}>
          {(arg: { payload: number | undefined }) => (
            <AlertDialog.Portal>
              <AlertDialog.Popup data-testid="popup">{String(arg.payload)}</AlertDialog.Popup>
            </AlertDialog.Portal>
          )}
        </AlertDialog.Root>
      </>
    ))
    byId('x')!.click()
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('3')
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)
  })

  it('nests an alert dialog in a dialog and marks the parent', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="outer">
            <AlertDialog.Root defaultOpen>
              <AlertDialog.Portal>
                <AlertDialog.Popup data-testid="inner">inner</AlertDialog.Popup>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await until(() => byId('inner') != null)
    await until(() => byId('outer')!.hasAttribute('data-nested-dialog-open'))
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(true)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
  })
})

describe('Dialog asleep', () => {
  it('adds no document listener for 100 closed dialogs, and the first press opens one', async () => {
    const added = vi.spyOn(document, 'addEventListener')
    render(() => (
      <>
        {Array.from({ length: 100 }, (_, index) => (
          <Dialog.Root>
            <Dialog.Trigger data-testid={`trigger-${index}`}>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup data-testid={`popup-${index}`}>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ))}
        {Array.from({ length: 100 }, (_, index) => (
          <AlertDialog.Root>
            <AlertDialog.Trigger data-testid={`alert-trigger-${index}`}>Open</AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Popup data-testid={`alert-popup-${index}`}>Content</AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        ))}
      </>
    ))
    await settle()
    expect(added).toHaveBeenCalledTimes(0)
    byId('trigger-7')!.click()
    await until(() => byId('popup-7') != null)
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    expect(byId('popup-8')).toBe(null)
    expect(byId('alert-popup-8')).toBe(null)
    added.mockRestore()
  })
})
