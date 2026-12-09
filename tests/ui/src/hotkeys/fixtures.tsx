import * as React from 'react'
import * as HotkeysModule from '@base-ui/react/hotkeys'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { screen } from '@mui/internal-test-utils'

/**
 * Shared by the Hotkeys suite. Upstream has no shortcut API (its Toast viewport hard-codes F6):
 * decision 85 (`docs/design/log/hotkeys.md`, rows 1 to 39) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has none of the four functions, and the suite skips (`ported`) instead of failing to link.
 */
const namespace = HotkeysModule as Record<string, any>

export interface RegisterHotkeyOptions {
  target?: Element | Document
  control?: Element
  editable?: boolean
  repeat?: boolean
  preventDefault?: boolean
}

export const registerHotkey = namespace.registerHotkey as (
  hotkey: string,
  callback: (event: KeyboardEvent) => void,
  options?: RegisterHotkeyOptions,
) => () => void
export const matchesHotkey = namespace.matchesHotkey as (
  event: KeyboardEvent,
  hotkey: string,
  options?: { apple?: boolean },
) => boolean
export const isValidHotkey = namespace.isValidHotkey as (hotkey: string) => boolean
export const getHotkeyKeys = namespace.getHotkeyKeys as (
  hotkey: string,
  options?: { apple?: boolean },
) => string[][]

export const ported = [registerHotkey, matchesHotkey, isValidHotkey, getHotkeyKeys].every(
  (value) => value != null,
)

export const byTestId = (id: string) => screen.getByTestId(id)

/** The deepest focused element, through open shadow roots. */
export function activeElement(): Element {
  let element: Element | null = document.activeElement
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement
  }
  return element ?? document.body
}

export interface HostProps {
  hotkey: string
  onHotkey: (event: KeyboardEvent) => void
  /** The test id of an element of the page that the hotkey operates. */
  controlId?: string
  options?: RegisterHotkeyOptions
}

/**
 * Registers in the framework's mount effect and returns the cleanup the framework runs on
 * unmount, the way an app does.
 */
export function Host({ hotkey, onHotkey, controlId, options }: HostProps) {
  React.useEffect(() => {
    const control = controlId
      ? (document.querySelector(`[data-testid="${controlId}"]`) ?? undefined)
      : undefined
    return registerHotkey(hotkey, onHotkey, { ...options, control })
  }, [])
  return <span data-testid="host" />
}

/**
 * A page with a control of each kind the key rules name. `handled` has its own `onKeyDown`, in the
 * framework's own handler system, that prevents `k`. `outer` holds `inner`, which holds a button,
 * and a button of its own.
 */
export function Page({ host = null }: { host?: HostProps | null }) {
  return (
    <div data-testid="page">
      <button type="button" data-testid="button">
        Button
      </button>
      <button
        type="button"
        data-testid="handled"
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === 'k') {
            event.preventDefault()
          }
        }}
      >
        Handled
      </button>
      <a href="#hotkeys-link" data-testid="link">
        Link
      </a>
      <input data-testid="input" />
      <textarea data-testid="textarea" />
      <div data-testid="editable" contentEditable suppressContentEditableWarning tabIndex={0} />
      <input type="checkbox" data-testid="checkbox" />
      <input type="range" data-testid="range" />
      <input type="radio" name="hotkeys-radio" data-testid="radio" />
      <div role="button" tabIndex={0} data-testid="role-button">
        Role button
      </div>
      <div role="tablist">
        <div role="tab" tabIndex={0} data-testid="tab">
          Tab
        </div>
      </div>
      <div role="menu">
        <div role="menuitem" tabIndex={0} data-testid="menuitem">
          Item
        </div>
      </div>
      <div role="listbox" tabIndex={0} data-testid="listbox">
        <div role="option" tabIndex={-1} data-testid="option">
          One
        </div>
      </div>
      <div tabIndex={0} data-testid="plain">
        Plain
      </div>
      <section data-testid="outer">
        <div data-testid="inner">
          <button type="button" data-testid="in-inner">
            Inner
          </button>
        </div>
        <button type="button" data-testid="in-outer">
          Outer
        </button>
      </section>
      {host ? <Host {...host} /> : null}
    </div>
  )
}

/** An open Menu with three items, and a button outside it. */
export function WithMenu() {
  return (
    <div>
      <button type="button" data-testid="outside">
        Outside
      </button>
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item data-testid="menu-one">One</Menu.Item>
              <Menu.Item data-testid="menu-two">Two</Menu.Item>
              <Menu.Item data-testid="menu-three">Three</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}

/** A button on the page and an open modal Dialog with a button and a close button. */
export function WithModal() {
  return (
    <div>
      <button type="button" data-testid="page-button">
        Page
      </button>
      <Dialog.Root defaultOpen modal>
        <Dialog.Portal>
          <Dialog.Popup data-testid="dialog">
            <Dialog.Title>Settings</Dialog.Title>
            <button type="button" data-testid="in-dialog">
              Save
            </button>
            <Dialog.Close data-testid="close">Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

/** Whether an element or an ancestor is hidden from the page the way row 26 reads it. */
export const isMarked = (element: Element) =>
  element.closest('[hidden], [inert], [aria-hidden="true"]') != null

/** A plain element appended to `body`, outside the framework. */
export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: Element = document.body,
) {
  const element = document.createElement(tag)
  parent.append(element)
  return element
}

/** An open shadow root on a host appended to `body`. */
export function createShadowHost() {
  const host = createElement('div')
  const shadowRoot = host.attachShadow({ mode: 'open' })
  return { host, shadowRoot, remove: () => host.remove() }
}
