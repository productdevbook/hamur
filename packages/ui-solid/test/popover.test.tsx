import { createEffect, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Popover } from '../src/popover'
import { Select } from '../src/select'
import type { PopoverRootActions } from '../src/popover'
import { enableReactivityDiagnostics, takeReactivityDiagnostics } from './diagnostics'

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

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Basic(props: {
  rootProps?: Record<string, any>
  popupProps?: Record<string, any>
  triggerProps?: Record<string, any>
}) {
  return (
    <Popover.Root {...props.rootProps}>
      <Popover.Trigger data-testid="trigger" {...props.triggerProps}>
        Open
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Backdrop data-testid="backdrop" />
        <Popover.Positioner data-testid="positioner">
          <Popover.Popup data-testid="popup" {...props.popupProps}>
            <Popover.Arrow data-testid="arrow" />
            <Popover.Title data-testid="title">Title</Popover.Title>
            <Popover.Description data-testid="description">Description</Popover.Description>
            <input data-testid="input" />
            <Popover.Close data-testid="close">Close</Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

describe('Solid Popover', () => {
  it('opens, labels the popup and closes, returning focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} />)
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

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
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
    await until(() => popup.contains(document.activeElement))
    expect(popup.contains(document.activeElement)).toBe(true)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    await until(() => document.activeElement === trigger)
    expect(document.activeElement).toBe(trigger)
  })

  // BN-268: one revision signal for the whole store, the implicit trigger sync, the unmount after
  // the exit and the positioner's style each made an effect run again for its own write.
  it('opens and closes without an effect running again for its own write', async () => {
    enableReactivityDiagnostics()
    render(() => <Basic />)
    const trigger = byId('trigger')!
    trigger.click()
    await until(() => byId('popup') != null)
    await until(() => /translate\(/.test(byId('positioner')!.getAttribute('style') ?? ''))
    expect(byId('popup')).not.toBe(null)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    await settle()
    expect(
      takeReactivityDiagnostics().filter((finding) =>
        finding.startsWith('EFFECT_WRITES_OWN_SOURCE'),
      ),
    ).toEqual([])
  })

  it('positions the positioner against the trigger once open', async () => {
    render(() => <Basic rootProps={{ defaultOpen: true }} />)
    await until(() => byId('positioner') != null)
    // Floating UI resolves in a promise after the flush.
    await until(() => /translate\(/.test(byId('positioner')!.getAttribute('style') ?? ''))
    const style = byId('positioner')!.getAttribute('style') ?? ''
    expect(style).toContain('position: absolute')
    expect(style).toMatch(/translate\(/)
    // The size middleware and the transform origin write custom properties onto the element.
    expect(style).toContain('--anchor-width')
    expect(style).toContain('--transform-origin')
  })

  it('does not move focus when initialFocus is false', async () => {
    render(() => <Basic popupProps={{ initialFocus: false }} />)
    const trigger = byId('trigger')!
    trigger.focus()
    trigger.click()
    await until(() => byId('popup') != null)
    await settle()
    // The guards next to the trigger are added without moving it, which would drop its focus.
    expect(byId('trigger')).toBe(trigger)
    expect(document.activeElement).toBe(trigger)
    expect(trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    expect(trigger.nextElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
  })

  it('writes the trigger guards’ hidden style as the browser serializes React’s', async () => {
    render(() => <Basic popupProps={{ initialFocus: false }} />)
    const trigger = byId('trigger')!
    trigger.click()
    await until(() => byId('popup') != null)
    await settle()
    const guard = trigger.nextElementSibling!
    expect(guard.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    // React writes the style a property at a time, which the browser serializes with units.
    const style = guard.getAttribute('style')!
    expect(style).toContain('border: 0px')
    expect(style).toContain('left: 0px')
    expect(style).not.toMatch(/border: 0(;|$)/)
  })

  it('keeps the guard after the trigger before a portal node opened with it in the same parent', async () => {
    const [host, setHost] = createSignal<HTMLElement | null>(null)
    render(() => (
      <div data-testid="host" ref={setHost}>
        <Popover.Root>
          <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
          <Popover.Portal container={host()}>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup" initialFocus={false}>
                Content
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))
    await settle()
    const trigger = byId('trigger')!
    trigger.click()
    await until(() => byId('popup') != null)
    await settle()
    const portalNode = byId('popup')!.closest('[data-base-ui-portal]')!
    expect(portalNode.parentElement).toBe(byId('host'))
    // The guard mounts together with the popup, before React appends the portal node.
    const guard = trigger.nextElementSibling!
    expect(guard.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    expect(
      guard.compareDocumentPosition(portalNode) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // Again after a close: the closed popup's positioner does not count as one open before.
    await userEvent.setup().keyboard('{Escape}')
    await until(() => byId('popup') == null)
    trigger.click()
    await until(() => byId('popup') != null)
    await settle()
    const nextPortalNode = byId('popup')!.closest('[data-base-ui-portal]')!
    const nextGuard = trigger.nextElementSibling!
    expect(nextGuard.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    expect(
      nextGuard.compareDocumentPosition(nextPortalNode) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('works controlled and reports changes', async () => {
    const [open, setOpen] = createSignal(false)
    const onOpenChange = vi.fn((next: boolean) => setOpen(next))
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
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    expect(open()).toBe(true)
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('closes on Escape and exposes actionsRef', async () => {
    const actionsRef: { current: PopoverRootActions | null } = { current: null }
    render(() => <Basic rootProps={{ defaultOpen: true, actionsRef }} />)
    await until(() => byId('popup') != null)
    expect(typeof actionsRef.current?.close).toBe('function')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('opens a detached trigger with its payload and hands off to another trigger', async () => {
    const handle = Popover.createHandle<number>()
    render(() => (
      <>
        {[1, 2].map((payload) => (
          <Popover.Trigger
            handle={handle}
            id={`trigger-${payload}`}
            data-testid={`trigger-${payload}`}
            payload={payload}
          >
            Trigger {payload}
          </Popover.Trigger>
        ))}
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">Payload {payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </>
    ))
    byId('trigger-1')!.click()
    await until(() => byId('popup') != null)
    await until(() => byId('popup')!.textContent === 'Payload 1')
    expect(byId('popup')!.textContent).toBe('Payload 1')
    expect(byId('trigger-1')!.getAttribute('aria-expanded')).toBe('true')
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('false')

    handle.open('trigger-2')
    await until(() => byId('popup')?.textContent === 'Payload 2')
    expect(byId('popup')!.textContent).toBe('Payload 2')
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('hands off hover between detached triggers', async () => {
    const user = userEvent.setup()
    const handle = Popover.createHandle<number>()
    render(() => (
      <>
        {[1, 2].map((payload) => (
          <Popover.Trigger
            handle={handle}
            id={`trigger-${payload}`}
            data-testid={`trigger-${payload}`}
            payload={payload}
            openOnHover
            delay={0}
            closeDelay={100}
          >
            Trigger {payload}
          </Popover.Trigger>
        ))}
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">Payload {payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </>
    ))
    await user.hover(byId('trigger-1')!)
    await until(() => byId('popup')?.textContent === 'Payload 1')
    expect(byId('popup')!.textContent).toBe('Payload 1')
    await user.hover(byId('trigger-2')!)
    await until(() => byId('popup')?.textContent === 'Payload 2')
    expect(byId('popup')!.textContent).toBe('Payload 2')
  })

  it('closes and moves focus before the trigger when tabbing backward from the trigger', async () => {
    const user = userEvent.setup()
    render(() => (
      <div>
        <input data-testid="before" />
        <Popover.Root defaultOpen>
          <Popover.Trigger data-testid="trigger">Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner">
              <Popover.Popup data-testid="popup">
                <input data-testid="input-inside" />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <input />
      </div>
    ))
    const trigger = byId('trigger')!
    // The guards around the trigger are added once its element is registered.
    await until(
      () => trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard') === true,
    )
    await settle()
    trigger.focus()
    await user.tab({ shift: true })
    await settle()
    expect(document.activeElement).toBe(byId('before'))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('unmounts through actionsRef while an exit animation is pending, and clears the active trigger', async () => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    const actionsRef: { current: PopoverRootActions | null } = { current: null }
    const [open, setOpen] = createSignal(false)

    function UnmountOnClose(props: { open: boolean }) {
      createEffect(
        () => props.open,
        (isOpen) => {
          if (!isOpen) {
            actionsRef.current?.unmount()
          }
        },
      )
      return null
    }

    render(() => (
      <Popover.Root actionsRef={actionsRef} open={open()} onOpenChange={setOpen}>
        <Popover.Trigger data-testid="trigger-1">Trigger 1</Popover.Trigger>
        <Popover.Trigger data-testid="trigger-2">Trigger 2</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup
              data-testid="popup"
              render={(props, state) => (
                <div {...props}>
                  <UnmountOnClose open={state.open} />
                </div>
              )}
            />
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    byId('trigger-1')!.click()
    await until(() => byId('popup') != null)
    expect(byId('trigger-1')!.getAttribute('aria-expanded')).toBe('true')

    // A pending exit animation leaves the part's `unmount` call as the only one.
    Object.defineProperty(byId('popup')!, 'getAnimations', {
      value: () => [{ finished: new Promise(() => {}) }],
      configurable: true,
    })
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(byId('trigger-1')!.getAttribute('aria-expanded')).toBe('false')

    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    // The active trigger was cleared: no trigger is left as the one that opened the popover.
    expect(byId('trigger-1')!.getAttribute('aria-expanded')).toBe('false')
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('false')
  })
})

function Labelled(props: { title?: { id?: string } | undefined }) {
  return (
    <Popover.Root>
      <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popup">
            {props.title && <Popover.Title {...props.title}>Title</Popover.Title>}
            <Popover.Description id="description">Description</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

describe('Solid Popover id references', () => {
  it('names the popup from the trigger only while the popup is open', async () => {
    render(() => <Labelled />)
    const trigger = byId('trigger')!
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    trigger.click()
    await until(() => byId('popup') != null)
    await settle()
    const popup = byId('popup')!
    expect(popup.id).not.toBe('')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    trigger.click()
    await until(() => !trigger.hasAttribute('aria-controls'))
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
  })

  it('labels the popup by the title and describes it by the description', async () => {
    render(() => <Labelled title={{}} />)
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    await settle()
    const popup = byId('popup')!
    const title = popup.querySelector('h2')!
    expect(title.id).not.toBe('')
    expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
    expect(popup.getAttribute('aria-describedby')).toBe('description')
  })

  it("names the author's id on the title", async () => {
    render(() => <Labelled title={{ id: 'author-title' }} />)
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('popup')!.getAttribute('aria-labelledby')).toBe('author-title')
  })

  it('leaves aria-labelledby out without a title', async () => {
    render(() => <Labelled />)
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('popup')!.hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('Solid Popover asleep', () => {
  it('adds no document listener for 100 closed popovers, and the first press opens one', async () => {
    const added = vi.spyOn(document, 'addEventListener')
    render(() => (
      <>
        {Array.from({ length: 100 }, (_, index) => (
          <Popover.Root>
            <Popover.Trigger data-testid={`trigger-${index}`}>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid={`popup-${index}`}>Content</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ))}
      </>
    ))
    await settle()
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelector('[role="dialog"]')).toBe(null)

    byId('trigger-7')!.click()
    await until(() => byId('popup-7') != null)
    expect(byId('trigger-7')!.getAttribute('aria-expanded')).toBe('true')
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    added.mockRestore()
  })

  it('keeps the popover open when Escape closes a select whose trigger still has focus', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">
              <Select.Root modal={false}>
                <Select.Trigger data-testid="select-trigger">
                  <Select.Value placeholder="Pick" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner alignItemWithTrigger={false}>
                    <Select.Popup data-testid="select-popup">
                      <Select.Item value="one">One</Select.Item>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    await until(() => byId('select-trigger') != null)
    const trigger = byId('select-trigger')!
    trigger.focus()
    trigger.click()
    await until(() => byId('select-popup') != null)
    trigger.focus()
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    expect(byId('select-popup')?.hasAttribute('data-closed') ?? true).toBe(true)
    expect(byId('popup')).not.toBe(null)
  })
})
