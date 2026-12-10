import * as React from 'react'
import { FocusTrap } from '@base-ui/react/focus-trap'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Focus Trap suite. Upstream has no public focus trap: decision 54
 * (`docs/design/log/focus-trap.md`) is the spec.
 *
 * Elements are found by `data-testid`: `page`, `before`, `after`, `open`, `aside`, `note`, `live`,
 * `trap` (the region), `name`, `save`, `close` (the default controls, in that order), `help` (the
 * `inside` button), `outer`, `inner` and their controls, `dialog`, `menu-trigger`, `menu-popup`,
 * `frame`, `remove`.
 */

/** The default content: an input, then Save, then Close. */
export function Controls(props: { onClose?: () => void }) {
  return (
    <React.Fragment>
      <input data-testid="name" aria-label="Name" />
      <button type="button" data-testid="save">
        Save
      </button>
      <button type="button" data-testid="close" onClick={props.onClose}>
        Close
      </button>
    </React.Fragment>
  )
}

/** Nothing tabbable: a paragraph only. */
export function NoControls() {
  return <p data-testid="text">Nothing to press here.</p>
}

/**
 * Before, an `aside` holding a note and the trap, After, and a live region. `trapProps` are passed
 * to the trap as given, so it is uncontrolled and active unless they say otherwise.
 */
export function Page(props: { trapProps?: Record<string, any>; children?: any }) {
  return (
    <div data-testid="page">
      <button type="button" data-testid="before">
        Before
      </button>
      <aside data-testid="aside">
        <p data-testid="note">Outside the trap, beside it.</p>
        <FocusTrap data-testid="trap" {...props.trapProps}>
          {props.children ?? <Controls />}
        </FocusTrap>
      </aside>
      <button type="button" data-testid="after">
        After
      </button>
      <div aria-live="polite" data-testid="live">
        Saved
      </div>
    </div>
  )
}

/** A trap with no tabbable content. Not modal unless `trapProps` say so: a modal one warns. */
export function Empty(props: { trapProps?: Record<string, any> }) {
  return (
    <Page trapProps={{ modal: false, ...props.trapProps }}>
      <NoControls />
    </Page>
  )
}

export interface ControlledProps {
  /** Omitted: the trap is uncontrolled (`defaultActive` from `trapProps`). */
  active?: boolean
  /** Whether the trap is rendered at all; on by default. */
  mounted?: boolean
  /** Whether the Open button is rendered; on by default. */
  showOpen?: boolean
  /** A 3000px spacer between Open and the trap, so the trap starts below the fold. */
  spacer?: boolean
  trapProps?: Record<string, any>
  children?: any
}

/**
 * Everything is driven by props (`setProps`): Before, Open, the trap holding the controls (or
 * `children`), After. The Open button does nothing by itself.
 */
export function Controlled(props: ControlledProps) {
  const { active, mounted = true, showOpen = true, spacer = false, trapProps, children } = props
  return (
    <div data-testid="page">
      <button type="button" data-testid="before">
        Before
      </button>
      {showOpen ? (
        <button type="button" data-testid="open">
          Open
        </button>
      ) : null}
      {spacer ? <div data-testid="spacer" style={{ height: '3000px' }} /> : null}
      {mounted ? (
        <FocusTrap data-testid="trap" {...(active === undefined ? {} : { active })} {...trapProps}>
          {children ?? <Controls />}
        </FocusTrap>
      ) : null}
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

/**
 * The app keeps `active` in state: Open activates the trap, Close inside it deactivates it, and
 * a change the trap asks for is kept unless `onActiveChange` canceled it.
 */
export function Toggle(props: { trapProps?: Record<string, any>; spacer?: boolean }) {
  const { onActiveChange, ...trapProps } = props.trapProps ?? {}
  const [active, setActive] = React.useState(false)
  return (
    <div data-testid="page">
      <button type="button" data-testid="before">
        Before
      </button>
      <button type="button" data-testid="open" onClick={() => setActive(true)}>
        Open
      </button>
      {props.spacer ? <div data-testid="spacer" style={{ height: '3000px' }} /> : null}
      <FocusTrap
        data-testid="trap"
        {...trapProps}
        active={active}
        onActiveChange={(next: boolean, details: any) => {
          onActiveChange?.(next, details)
          if (!details.isCanceled) {
            setActive(next)
          }
        }}
      >
        <Controls onClose={() => setActive(false)} />
      </FocusTrap>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

/**
 * A trap whose `inside` is the Help button, a fixed toolbar button outside the trap's DOM (a
 * function reading it, unless `trapProps.inside` replaces it). `showHelp={false}` leaves the
 * button out.
 */
export function WithInside(props: { trapProps?: Record<string, any>; showHelp?: boolean }) {
  return (
    <div data-testid="page">
      <button type="button" data-testid="before">
        Before
      </button>
      <FocusTrap
        data-testid="trap"
        inside={() => [document.querySelector<HTMLElement>('[data-testid="help"]')]}
        {...props.trapProps}
      >
        <Controls />
      </FocusTrap>
      <button type="button" data-testid="after">
        After
      </button>
      {props.showHelp === false ? null : (
        <button
          type="button"
          data-testid="help"
          style={{ position: 'fixed', top: '0px', right: '0px' }}
        >
          Help
        </button>
      )}
    </div>
  )
}

/**
 * An outer trap (uncontrolled, active) holding an input, Open inner, and an inner trap the app
 * keeps in state: Open inner activates it, Close inner deactivates it.
 */
export function Nested(props: {
  outerProps?: Record<string, any>
  innerProps?: Record<string, any>
}) {
  const { onActiveChange, ...innerProps } = props.innerProps ?? {}
  const [inner, setInner] = React.useState(false)
  return (
    <div data-testid="page">
      <button type="button" data-testid="before">
        Before
      </button>
      <FocusTrap data-testid="outer" {...props.outerProps}>
        <input data-testid="outer-input" aria-label="Outer" />
        <button type="button" data-testid="open-inner" onClick={() => setInner(true)}>
          Open inner
        </button>
        <FocusTrap
          data-testid="inner"
          {...innerProps}
          active={inner}
          onActiveChange={(next: boolean, details: any) => {
            onActiveChange?.(next, details)
            if (!details.isCanceled) {
              setInner(next)
            }
          }}
        >
          <input data-testid="inner-input" aria-label="Inner" />
          <button type="button" data-testid="close-inner" onClick={() => setInner(false)}>
            Close inner
          </button>
        </FocusTrap>
      </FocusTrap>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

/** A trap inside an open Base UI Dialog's popup. */
export function InDialog(props: {
  onOpenChange?: (open: boolean, details: any) => void
  trapProps?: Record<string, any>
}) {
  return (
    <Dialog.Root defaultOpen onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Profile</Dialog.Title>
          <FocusTrap data-testid="trap" {...props.trapProps}>
            <Controls />
          </FocusTrap>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A modal trap holding an input and a Base UI Menu, whose popup is portalled to `body`. */
export function WithMenu(props: {
  onOpenChange?: (open: boolean, details: any) => void
  trapProps?: Record<string, any>
}) {
  return (
    <Page trapProps={props.trapProps}>
      <input data-testid="name" aria-label="Name" />
      <Menu.Root onOpenChange={props.onOpenChange}>
        <Menu.Trigger data-testid="menu-trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="menu-popup">
              <Menu.Item data-testid="rename">Rename</Menu.Item>
              <Menu.Item data-testid="delete">Delete</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Page>
  )
}

/** The trap's controls with Remove, a button that removes itself when pressed. */
export function Removal(props: { trapProps?: Record<string, any> }) {
  const [removed, setRemoved] = React.useState(false)
  return (
    <Page trapProps={props.trapProps}>
      <input data-testid="name" aria-label="Name" />
      {removed ? null : (
        <button type="button" data-testid="remove" onClick={() => setRemoved(true)}>
          Remove
        </button>
      )}
      <button type="button" data-testid="close">
        Close
      </button>
    </Page>
  )
}

/** A First button, then a radio group of three (`name="size"`). */
export function Radios() {
  return (
    <React.Fragment>
      <button type="button" data-testid="first">
        First
      </button>
      <input type="radio" name="size" value="small" aria-label="Small" data-testid="small" />
      <input type="radio" name="size" value="medium" aria-label="Medium" data-testid="medium" />
      <input type="radio" name="size" value="large" aria-label="Large" data-testid="large" />
    </React.Fragment>
  )
}

/** An input, a same-origin `about:blank` iframe, then Close: fill the frame with `fillFrame()`. */
export function InFrame(props: { trapProps?: Record<string, any> }) {
  return (
    <Page trapProps={props.trapProps}>
      <input data-testid="name" aria-label="Name" />
      <iframe data-testid="frame" title="Embedded" />
      <button type="button" data-testid="close">
        Close
      </button>
    </Page>
  )
}

/** Writes an input into the `InFrame` iframe and returns it. */
export function fillFrame() {
  const frame = byId('frame') as HTMLIFrameElement
  const doc = frame.contentDocument!
  doc.body.innerHTML = '<input aria-label="In the frame" />'
  return doc.querySelector('input') as HTMLInputElement
}

/**
 * An open shadow root on a host appended to `body`, holding a Sibling button and the container to
 * render into. `remove()` takes the host out.
 */
export function createShadowHost() {
  const host = document.createElement('div')
  host.setAttribute('data-testid', 'shadow-host')
  document.body.appendChild(host)
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const sibling = document.createElement('button')
  sibling.type = 'button'
  sibling.textContent = 'Sibling'
  const container = document.createElement('div')
  shadowRoot.append(sibling, container)
  return { host, shadowRoot, sibling, container, remove: () => host.remove() }
}

/** The trap and its controls alone, for a shadow root (where `screen` cannot see). */
export function ShadowTrap(props: { trapProps?: Record<string, any> }) {
  return (
    <FocusTrap data-testid="trap" {...props.trapProps}>
      <Controls />
    </FocusTrap>
  )
}

export const byId = (testId: string) => screen.getByTestId(testId)
export const trap = () => byId('trap')

/** The region's first and last children, the guards while active. */
export const guards = (region: HTMLElement = trap()) => ({
  before: region.firstElementChild as HTMLElement,
  after: region.lastElementChild as HTMLElement,
})

export const isGuard = (element: Element | null) =>
  element != null && element.hasAttribute('data-base-ui-focus-guard')

/** `inert` written by a trap: the attribute and its marker. */
export const isMarked = (element: Element) =>
  element.hasAttribute('inert') && element.hasAttribute('data-base-ui-inert')

/** Neither `inert` nor the marker. */
export const isUnmarked = (element: Element) =>
  !element.hasAttribute('inert') && !element.hasAttribute('data-base-ui-inert')

/** The focused element, through open shadow roots. */
export function deepActiveElement(doc: Document = document) {
  let active: Element | null = doc.activeElement
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }
  return active
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Moves focus to `body`. */
export async function blurAll() {
  await act(async () => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
  })
}

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })

/** Two animation frames and a few tasks: whatever the trap queued has run. */
export async function settle() {
  await act(async () => {
    await nextFrame()
    await nextFrame()
    for (let index = 0; index < 3; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export interface KeyInit extends KeyboardEventInit {
  keyCode?: number
}

/**
 * Dispatches one `keydown` on `target` (focused or not) and reads, in the same task, whether it was
 * default-prevented and which element had focus right after it: no frame runs in between.
 */
export async function keyDown(target: Element, init: KeyInit) {
  const { keyCode, ...eventInit } = init
  const result = { prevented: false, focused: null as Element | null }
  await act(async () => {
    const view = target.ownerDocument.defaultView!
    const event = new view.KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...eventInit,
    })
    if (keyCode !== undefined) {
      Object.defineProperty(event, 'keyCode', { value: keyCode })
      Object.defineProperty(event, 'which', { value: keyCode })
    }
    result.prevented = !target.dispatchEvent(event)
    result.focused = deepActiveElement(target.ownerDocument)
  })
  return result
}

export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1]?.reason)
