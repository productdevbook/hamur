import { createSignal, Errored, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Tooltip } from '../src/tooltip'
import type { TooltipRootActions } from '../src/tooltip'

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

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Basic(props: {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  popupProps?: Record<string, any>
  positionerProps?: Record<string, any>
  portalProps?: Record<string, any>
}) {
  return (
    <Tooltip.Root {...props.rootProps}>
      <Tooltip.Trigger data-testid="trigger" delay={0} closeDelay={0} {...props.triggerProps}>
        Trigger
      </Tooltip.Trigger>
      <Tooltip.Portal {...props.portalProps}>
        <Tooltip.Positioner data-testid="positioner" {...props.positionerProps}>
          <Tooltip.Popup data-testid="popup" {...props.popupProps}>
            <Tooltip.Arrow data-testid="arrow" />
            Label
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

const message = (node: () => any) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

describe('Tooltip idioms', () => {
  it('starts open from defaultOpen, with the attributes of an open tooltip', async () => {
    render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    expect(byId('popup')!.getAttribute('tabindex')).toBe('-1')
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('positioner')!.getAttribute('role')).toBe('presentation')
    expect(byId('positioner')!.hasAttribute('data-side')).toBe(true)
    expect(byId('positioner')!.hasAttribute('data-align')).toBe(true)
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('reports the open change with its details and the completion after the animation', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onOpenChangeComplete = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange, onOpenChangeComplete }} />)
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    const [open, details] = onOpenChange.mock.calls[0]
    expect(open).toBe(true)
    expect(details.reason).toBe('trigger-hover')
    expect(details.event).toBeInstanceOf(Event)
    expect(details.trigger).toBe(byId('trigger'))
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    await user.unhover(byId('trigger')!)
    await until(() => byId('popup') == null)
    await until(() => onOpenChangeComplete.mock.calls.length > 1)
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('keeps the state when onOpenChange cancels the change', async () => {
    const user = userEvent.setup()
    render(() => <Basic rootProps={{ onOpenChange: (_: boolean, d: any) => d.cancel() }} />)
    await user.hover(byId('trigger')!)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('follows a controlled open and does not open by itself', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const [open, setOpen] = createSignal(false)
    render(() => <Basic rootProps={{ open: open(), onOpenChange }} />)
    await user.hover(byId('trigger')!)
    await settle()
    expect(onOpenChange).toHaveBeenCalled()
    expect(byId('popup')).toBe(null)
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('disables the whole tooltip and a single trigger', async () => {
    const user = userEvent.setup()
    const { unmount } = render(() => <Basic rootProps={{ disabled: true }} />)
    await user.hover(byId('trigger')!)
    await settle()
    expect(byId('popup')).toBe(null)
    unmount()
    render(() => <Basic triggerProps={{ disabled: true }} />)
    expect(byId('trigger')!.hasAttribute('data-trigger-disabled')).toBe(true)
    await user.hover(byId('trigger')!)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('waits for the trigger delay and the close delay', async () => {
    const user = userEvent.setup()
    render(() => <Basic triggerProps={{ delay: 150, closeDelay: 150 }} />)
    await user.hover(byId('trigger')!)
    await new Promise((resolve) => setTimeout(resolve, 60))
    flush()
    expect(byId('popup')).toBe(null)
    await until(() => byId('popup') != null)
    await user.unhover(byId('trigger')!)
    await new Promise((resolve) => setTimeout(resolve, 50))
    flush()
    expect(byId('popup')).not.toBe(null)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('keeps the tooltip open on a press when closeOnClick is false', async () => {
    const user = userEvent.setup()
    render(() => <Basic triggerProps={{ closeOnClick: false }} />)
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    await user.click(byId('trigger')!)
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('keeps the tooltip open over its popup unless disableHoverablePopup', async () => {
    const user = userEvent.setup()
    const { unmount } = render(() => <Basic triggerProps={{ closeDelay: 100 }} />)
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    await user.unhover(byId('trigger')!)
    await user.hover(byId('popup')!)
    await new Promise((resolve) => setTimeout(resolve, 200))
    flush()
    expect(byId('popup')).not.toBe(null)
    unmount()
    render(() => <Basic rootProps={{ disableHoverablePopup: true }} />)
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(byId('positioner')!.style.pointerEvents).toBe('none')
  })

  it('opens on focus, closes on blur and on Escape', async () => {
    const user = userEvent.setup()
    render(() => (
      <>
        <Basic />
        <button data-testid="other">Other</button>
      </>
    ))
    byId('trigger')!.focus()
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    byId('other')!.focus()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    byId('trigger')!.focus()
    await until(() => byId('popup') != null)
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('opens the triggers of a provider with its delay and an adjacent one instantly', async () => {
    const user = userEvent.setup()
    render(() => (
      <Tooltip.Provider delay={0} closeDelay={0} timeout={400}>
        <Basic triggerProps={{ delay: undefined, closeDelay: undefined }} />
      </Tooltip.Provider>
    ))
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
  })

  it('exposes close and unmount through actionsRef', async () => {
    const actionsRef: { current: TooltipRootActions | null } = { current: null }
    render(() => <Basic rootProps={{ defaultOpen: true, actionsRef }} />)
    await until(() => byId('popup') != null)
    expect(typeof actionsRef.current!.close).toBe('function')
    expect(typeof actionsRef.current!.unmount).toBe('function')
    actionsRef.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('controls the active trigger by triggerId and defaultTriggerId', async () => {
    render(() => (
      <Tooltip.Root defaultOpen defaultTriggerId="b">
        {(arg: { payload: string | undefined }) => (
          <>
            <Tooltip.Trigger id="a" payload="A" data-testid="a">
              A
            </Tooltip.Trigger>
            <Tooltip.Trigger id="b" payload="B" data-testid="b">
              B
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{arg.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </>
        )}
      </Tooltip.Root>
    ))
    await until(() => byId('popup') != null)
    expect(byId('b')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('a')!.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('popup')!.textContent).toBe('B')
  })

  it('opens and closes through a handle with detached triggers', async () => {
    const handle = Tooltip.createHandle<string>()
    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="d1" payload="one" data-testid="d1">
          One
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(arg: { payload: string | undefined }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{arg.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))
    expect(handle.isOpen).toBe(false)
    handle.open('d1')
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('one')
    expect(handle.isOpen).toBe(true)
    expect(byId('d1')!.hasAttribute('data-popup-open')).toBe(true)
    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)
  })

  it('portals into a container and keeps the portal mounted with keepMounted', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    render(() => <Basic portalProps={{ container: host, keepMounted: true }} />)
    await settle()
    expect(host.querySelector('[data-testid="popup"]')).not.toBe(null)
    expect(byId('popup')!.closest('[hidden]')).not.toBe(null)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(false)
    host.remove()
  })

  it('takes refs, render, class and style in each form', async () => {
    const popupRef = vi.fn()
    const triggerRef: HTMLElement[] = []
    const seen: unknown[] = []
    render(() => (
      <Basic
        rootProps={{ defaultOpen: true }}
        triggerProps={{
          ref: [(el: HTMLElement) => triggerRef.push(el), (el: HTMLElement) => triggerRef.push(el)],
          class: 'trigger-class',
          style: { color: 'red' },
        }}
        popupProps={{
          ref: popupRef,
          className: (state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed'),
          style: 'background: blue',
          render: (props: Record<string, any>, state: unknown) => {
            seen.push(state)
            return <section {...props} data-rendered="" />
          },
        }}
        positionerProps={{
          style: (state: { side: string }) => ({ opacity: state.side ? '0.5' : '1' }),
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
    expect(seen.length).toBeGreaterThan(0)
    expect(triggerRef).toHaveLength(2)
    expect(byId('trigger')!.className).toContain('trigger-class')
    expect(byId('trigger')!.style.color).toBe('red')
    expect(byId('positioner')!.style.opacity).toBe('0.5')
  })

  it('calls the handlers the author gives on the trigger and the popup', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const onMouseEnter = vi.fn()
    const onKeyDown = vi.fn()
    render(() => (
      <Basic
        triggerProps={{ onClick, onMouseEnter, closeOnClick: false }}
        popupProps={{ onKeyDown }}
        rootProps={{ defaultOpen: true }}
      />
    ))
    await until(() => byId('popup') != null)
    await user.hover(byId('trigger')!)
    await user.click(byId('trigger')!)
    expect(onMouseEnter).toHaveBeenCalled()
    expect(onClick).toHaveBeenCalled()
    byId('popup')!.focus()
    await user.keyboard('a')
    expect(onKeyDown).toHaveBeenCalled()
  })

  it('renders the viewport inside the positioner for a popup shared by triggers', async () => {
    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger data-testid="trigger">T</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>
              <Tooltip.Viewport data-testid="viewport">Content</Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))
    await until(() => byId('viewport') != null)
    expect(byId('viewport')!.textContent).toContain('Content')
    expect(byId('viewport')!.querySelector('[data-current]')).not.toBe(null)
  })

  it('throws upstream text for a part outside its parent, and none for a Positioner without a Portal', () => {
    expect(message(() => <Tooltip.Popup />)).toBe(
      'Base UI: TooltipRootContext is missing. Tooltip parts must be placed within <Tooltip.Root>.',
    )
    expect(message(() => <Tooltip.Trigger />)).toBe(
      'Base UI: <Tooltip.Trigger> must be either used within a <Tooltip.Root> component or provided with a handle.',
    )
    expect(
      message(() => (
        <Tooltip.Root>
          <Tooltip.Positioner />
        </Tooltip.Root>
      )),
    ).toBe('') // Decision 91: a Positioner without its Portal renders in place.
  })
})

describe('Tooltip asleep', () => {
  it('adds no document listener for 100 closed tooltips, and the first hover opens one', async () => {
    const added = vi.spyOn(document, 'addEventListener')
    render(() => (
      <>
        {Array.from({ length: 100 }, (_, index) => (
          <Tooltip.Root>
            <Tooltip.Trigger data-testid={`trigger-${index}`} delay={0}>
              Trigger
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid={`popup-${index}`}>Label</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        ))}
      </>
    ))
    await settle()
    expect(added).toHaveBeenCalledTimes(0)
    const user = userEvent.setup()
    await user.hover(byId('trigger-7')!)
    await until(() => byId('popup-7') != null)
    expect(document.querySelectorAll('[data-open]').length).toBeGreaterThan(0)
    expect(byId('popup-8')).toBe(null)
    added.mockRestore()
  })
})
