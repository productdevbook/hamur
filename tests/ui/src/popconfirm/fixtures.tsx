import * as React from 'react'
import { onTestFinished, vi } from 'vitest'
import * as PopconfirmModule from '@base-ui/react/popconfirm'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { screen, waitFor } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'

/**
 * Shared by the Popconfirm suite. Upstream has no popconfirm: decision 87
 * (`docs/design/log/popconfirm.md`, rows 1 to 33) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `Popconfirm`, and the suite skips (`ported`) instead of failing to link.
 *
 * `Scene` renders a button "Before", the Root (a Trigger "Delete", a Portal and a Popup holding a
 * Title, a Description, a Cancel and a Confirm), then a button "After". Test ids: `before`,
 * `trigger`, `positioner`, `popup`, `title`, `description`, `cancel`, `confirm`, `field`, `after`.
 */
const namespace = PopconfirmModule as Record<string, any>

export const Popconfirm = namespace.Popconfirm
export const ported = Popconfirm != null

export const TITLE = 'Delete this row?'
export const DESCRIPTION = 'It cannot be restored.'

/** Row 26's warnings, from the first word that is the part's own. */
export const CANCEL_WARNING = /Base UI: .*Cancel/s
export const NAME_WARNING = /Base UI: .*(accessible name|Title|aria-label)/s

export interface SceneProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  portalProps?: Record<string, any>
  positionerProps?: Record<string, any>
  popupProps?: Record<string, any>
  cancelProps?: Record<string, any>
  confirmProps?: Record<string, any>
  /** `false` leaves the part out. */
  title?: boolean
  description?: boolean
  cancel?: boolean
  /** Rendered in the Popup before the Title: a text field with the test id `field`. */
  field?: boolean
  fieldRef?: { current: unknown }
  /** A handle: the Trigger is then rendered before the Root, detached from it. */
  handle?: any
}

/** The Root and every part, without the buttons around it. */
export function Confirmation(props: SceneProps) {
  const { title = true, description = true, cancel = true, field = false } = props
  const detached = props.handle === undefined ? {} : { handle: props.handle }
  const opener = (
    <Popconfirm.Trigger data-testid="trigger" {...detached} {...props.triggerProps}>
      Delete
    </Popconfirm.Trigger>
  )
  return (
    <React.Fragment>
      {props.handle === undefined ? null : opener}
      <Popconfirm.Root {...detached} {...props.rootProps}>
        {props.handle === undefined ? opener : null}
        <Popconfirm.Portal {...props.portalProps}>
          <Popconfirm.Positioner data-testid="positioner" {...props.positionerProps}>
            <Popconfirm.Popup data-testid="popup" {...props.popupProps}>
              {field ? (
                <input data-testid="field" aria-label="Reason" ref={props.fieldRef} />
              ) : null}
              {title ? <Popconfirm.Title data-testid="title">{TITLE}</Popconfirm.Title> : null}
              {description ? (
                <Popconfirm.Description data-testid="description">
                  {DESCRIPTION}
                </Popconfirm.Description>
              ) : null}
              {cancel ? (
                <Popconfirm.Cancel data-testid="cancel" {...props.cancelProps}>
                  Cancel
                </Popconfirm.Cancel>
              ) : null}
              <Popconfirm.Confirm data-testid="confirm" {...props.confirmProps}>
                Confirm
              </Popconfirm.Confirm>
            </Popconfirm.Popup>
          </Popconfirm.Positioner>
        </Popconfirm.Portal>
      </Popconfirm.Root>
    </React.Fragment>
  )
}

/** `Confirmation` between the buttons "Before" and "After". */
export function Scene(props: SceneProps) {
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <Confirmation {...props} />
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export interface Controls {
  /** Set while the fixture renders: closes the Popconfirm from the app, with no press. */
  close?: () => void
  /** Set while the fixture renders: removes the whole Popconfirm from the tree. */
  hide?: () => void
}

/** `open` from state, set to false by `controls.close()` and by every change the Root reports. */
export function Controlled(props: SceneProps & { controls: Controls }) {
  const { controls, ...scene } = props
  const [open, setOpen] = React.useState(true)
  controls.close = () => setOpen(false)
  return (
    <Scene
      {...scene}
      rootProps={{
        ...scene.rootProps,
        open,
        onOpenChange(next: boolean, details: any) {
          scene.rootProps?.onOpenChange?.(next, details)
          setOpen(next)
        },
      }}
    />
  )
}

/** The whole Popconfirm, until `controls.hide()` removes it. */
export function Hideable(props: SceneProps & { controls: Controls }) {
  const { controls, ...scene } = props
  const [shown, setShown] = React.useState(true)
  controls.hide = () => setShown(false)
  return shown ? <Scene {...scene} /> : <p data-testid="gone">Removed</p>
}

export interface RowsProps {
  handle: any
  onConfirm?: (details: any) => unknown
  onOpenChange?: (open: boolean, details: any) => void
  /** `false` leaves `finalFocus` out of the Popup. */
  finalFocus?: boolean
  rows?: number[]
}

/**
 * Three detached Triggers `row-1` to `row-3` (payload: the row's number) and one Popconfirm for
 * all. A confirm removes its row. The button `table-end` follows the rows and is the Popup's
 * `finalFocus`.
 */
export function Rows(props: RowsProps) {
  const { handle, finalFocus = true } = props
  const [rows, setRows] = React.useState(props.rows ?? [1, 2, 3])
  const end = React.useRef<HTMLButtonElement>(null)
  const focus = finalFocus ? { finalFocus: end } : {}
  return (
    <div>
      {rows.map((row) => (
        <Popconfirm.Trigger
          key={row}
          handle={handle}
          payload={row}
          id={`row-${row}`}
          data-testid={`row-${row}`}
        >
          {`Delete ${row}`}
        </Popconfirm.Trigger>
      ))}
      <button type="button" ref={end} data-testid="table-end">
        End
      </button>
      <Popconfirm.Root
        handle={handle}
        onOpenChange={props.onOpenChange}
        onConfirm={(details: any) => {
          const result = props.onConfirm?.(details)
          setRows((current) => current.filter((row) => row !== details.payload))
          return result
        }}
      >
        {({ payload }: { payload: unknown }) => (
          <Popconfirm.Portal>
            <Popconfirm.Positioner data-testid="positioner">
              <Popconfirm.Popup data-testid="popup" {...focus}>
                <Popconfirm.Title data-testid="title">{`Delete row ${payload}?`}</Popconfirm.Title>
                <Popconfirm.Cancel data-testid="cancel">Cancel</Popconfirm.Cancel>
                <Popconfirm.Confirm data-testid="confirm">Confirm</Popconfirm.Confirm>
              </Popconfirm.Popup>
            </Popconfirm.Positioner>
          </Popconfirm.Portal>
        )}
      </Popconfirm.Root>
    </div>
  )
}

/** A Popconfirm in the Popup of an open Dialog; the button `dialog-button` is in the Dialog only. */
export function InDialog(props: SceneProps) {
  return (
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog-popup">
          <Dialog.Title>Settings</Dialog.Title>
          <button type="button" data-testid="dialog-button">
            Inside the dialog
          </button>
          <Confirmation {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A Popconfirm whose Trigger is an item of an open Menu, which stays open on the press. */
export function InMenu(props: SceneProps) {
  return (
    <Menu.Root defaultOpen>
      <Menu.Trigger data-testid="menu-trigger">Actions</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="menu-popup">
            <Popconfirm.Root {...props.rootProps}>
              <Popconfirm.Trigger data-testid="trigger" render={<Menu.Item closeOnClick={false} />}>
                Delete
              </Popconfirm.Trigger>
              <Popconfirm.Portal>
                <Popconfirm.Positioner data-testid="positioner">
                  <Popconfirm.Popup data-testid="popup">
                    <Popconfirm.Title data-testid="title">{TITLE}</Popconfirm.Title>
                    <Popconfirm.Cancel data-testid="cancel">Cancel</Popconfirm.Cancel>
                    <Popconfirm.Confirm data-testid="confirm">Confirm</Popconfirm.Confirm>
                  </Popconfirm.Popup>
                </Popconfirm.Positioner>
              </Popconfirm.Portal>
            </Popconfirm.Root>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryTestId = (id: string) => screen.queryByTestId(id)
export const trigger = () => byTestId('trigger')
export const popup = () => byTestId('popup')
export const queryPopup = () => queryTestId('popup')
export const cancel = () => byTestId('cancel')
export const confirm = () => byTestId('confirm')

/** The test ids of the parts that carry `data-pending`. */
export const PENDING_PARTS = ['popup', 'cancel', 'confirm']

/** Waits until the pointer can reach an element: a Positioner ignores it until it is positioned. */
export async function clickable(element: Element) {
  await waitFor(() => {
    expect(getComputedStyle(element).pointerEvents).not.toBe('none')
  })
}

export async function press(user: { click(element: Element): Promise<void> }, element: Element) {
  await clickable(element)
  await user.click(element)
}

export async function waitForOpen() {
  await waitFor(() => {
    expect(queryPopup()).not.toBe(null)
  })
}

export async function waitForClosed() {
  await waitFor(() => {
    expect(queryPopup()).toBe(null)
  })
}

/** Presses the Trigger and waits for the Popup and for focus to move into it. */
export async function openWith(user: { click(element: Element): Promise<void> }) {
  await press(user, trigger())
  await waitForOpen()
  await waitFor(() => {
    expect(popup().contains(document.activeElement)).toBe(true)
  })
}

/** `[open, reason]` of each call of an `onOpenChange` spy, as `open:reason`. */
export const changes = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => `${call[0]}:${call[1].reason}`)

export interface Deferred<T = void> {
  promise: Promise<T>
  resolve(value: T): void
  reject(reason?: unknown): void
}

/** A promise the test settles itself. */
export function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

/** A thenable that is not a promise: the test calls `settle` to fulfil it. */
export function thenable() {
  const state = { fulfil: () => {} }
  const value = {
    // oxlint-disable-next-line unicorn/no-thenable -- the thenable is what the test hands the component
    then(onFulfilled: () => void) {
      state.fulfil = onFulfilled
    },
  }
  return { value, settle: () => state.fulfil() }
}

/**
 * Collects the promise rejections nobody handled until the end of the test, and keeps the runner
 * from reporting them as errors. A rejection is reported once the microtasks have run, before the
 * next task, so the end of an `act` (which ends in a task) has seen it.
 */
export function trackUnhandledRejections() {
  const reasons: unknown[] = []
  if (isJSDOM) {
    const node = (globalThis as any).process
    const listener = (reason: unknown) => {
      reasons.push(reason)
    }
    node.on('unhandledRejection', listener)
    onTestFinished(() => {
      node.off('unhandledRejection', listener)
    })
  } else {
    const listener = (event: PromiseRejectionEvent) => {
      event.preventDefault()
      reasons.push(event.reason)
    }
    window.addEventListener('unhandledrejection', listener)
    // The browser runner logs the event itself once a page listener exists.
    const original = console.error
    console.error = (...args: unknown[]) => {
      if (
        !args.some(
          (arg) =>
            typeof PromiseRejectionEvent !== 'undefined' && arg instanceof PromiseRejectionEvent,
        )
      ) {
        original(...args)
      }
    }
    onTestFinished(() => {
      window.removeEventListener('unhandledrejection', listener)
      console.error = original
    })
  }
  return reasons
}

/**
 * Collects what reaches the page as an uncaught error from an event handler: the window's `error`
 * event, or the console where a framework reports a handler's error itself. Only `expected` is
 * taken; any other console error goes on to the console.
 */
export function trackThrown(expected: unknown) {
  const thrown: unknown[] = []
  const listener = (event: ErrorEvent) => {
    if (event.error === expected) {
      event.preventDefault()
      thrown.push(event.error)
    }
  }
  window.addEventListener('error', listener)
  const original = console.error
  console.error = (...args: unknown[]) => {
    if (args.includes(expected)) {
      thrown.push(expected)
      return
    }
    // The browser runner logs an error event itself once a page listener exists.
    const message = expected instanceof Error ? expected.message : undefined
    if (message && args.some((arg) => arg instanceof Error && arg.message.endsWith(message))) {
      return
    }
    original(...args)
  }
  onTestFinished(() => {
    window.removeEventListener('error', listener)
    console.error = original
  })
  return thrown
}

/** The `console.warn` messages, collected until the end of the test. */
export function collectWarnings() {
  const messages: string[] = []
  const spy = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    messages.push(args.map(String).join(' '))
  })
  onTestFinished(() => {
    spy.mockRestore()
  })
  return messages
}
