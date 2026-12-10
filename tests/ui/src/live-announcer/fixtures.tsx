import * as React from 'react'
import * as LiveAnnouncerModule from '@base-ui/react/live-announcer'
import { Dialog } from '@base-ui/react/dialog'
import { screen } from '@mui/internal-test-utils'
import { renderedAttributeNames } from '../neutral/hydration'

/**
 * Shared by the Live Announcer suite. Upstream has no app-level announcer (its Toast, Combobox and
 * Filter Dropdown regions announce their own content): decision 79
 * (`docs/design/log/live-announcer.md`, rows 1 to 33) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `LiveAnnouncer` or `announce`, and the suite skips (`ported`) instead of failing to
 * link.
 */
const namespace = LiveAnnouncerModule as Record<string, any>

export const LiveAnnouncer = namespace.LiveAnnouncer
export const announce = namespace.announce as (
  message: string,
  options?: { politeness?: 'polite' | 'assertive' },
) => void
export const ported = LiveAnnouncer != null && announce != null

/** Row 14 and row 17, in milliseconds. */
export const MOUNT_DELAY = 200
export const CLEAR_DELAY = 7000

/** Row 16: appended to a message announced twice in a row. */
export const MARKER = '⁠'

/** Decision 77 row 5, in its order: what the container writes. */
export const DECLARATIONS = [
  'clip-path: inset(50%)',
  'overflow: hidden',
  'white-space: nowrap',
  'border: 0',
  'padding: 0',
  'width: 1px',
  'height: 1px',
  'margin: -1px',
  'position: absolute',
]

/** The text the engine serializes for `declarations`, so that engines that expand shorthands agree. */
export function serialize(declarations: string, overrides: Record<string, string> = {}) {
  const probe = document.createElement('div')
  probe.style.cssText = declarations
  for (const [name, value] of Object.entries(overrides)) {
    probe.style.setProperty(name, value)
  }
  return probe.style.cssText
}

export const HIDDEN_TEXT = serialize(`${DECLARATIONS.join('; ')};`)

export type Politeness = 'polite' | 'assertive'

export const byTestId = (id: string) => screen.getByTestId(id)

/** Row 4: the polite region is the container's first child, the assertive region its second. */
export function region(politeness: Politeness, id = 'announcer') {
  return byTestId(id).children[politeness === 'polite' ? 0 : 1] as HTMLElement
}

/** The text of each message a region holds, in order (row 13: one `div` per message). */
export function messages(element: Element) {
  return Array.from(element.children).map((child) => child.textContent)
}

/** The messages of the polite region of each part, by test id. */
export function heard(ids: string[], politeness: Politeness = 'polite') {
  return Object.fromEntries(ids.map((id) => [id, messages(region(politeness, id))]))
}

/** A lone part. */
export function Basic(props: Record<string, any>) {
  return <LiveAnnouncer data-testid="announcer" {...props} />
}

/**
 * A part at the root and one in a section that also holds a button. `section` and `root` are
 * props so that a test can mount them in either order with `setProps`.
 */
export function Scene({ root = true, section = true }: { root?: boolean; section?: boolean }) {
  return (
    <div data-testid="scene">
      <main>
        {root ? <LiveAnnouncer data-testid="root-announcer" /> : null}
        <button type="button" data-testid="outside">
          Outside
        </button>
      </main>
      <section data-testid="section">
        {section ? (
          <div data-testid="section-wrapper">
            <LiveAnnouncer data-testid="section-announcer" />
          </div>
        ) : null}
        <button type="button" data-testid="in-section">
          Save
        </button>
      </section>
    </div>
  )
}

/** Two parts in sibling sections and a button in a third; neither part shares more with the button than the other. */
export function Siblings({ a = true, b = true }: { a?: boolean; b?: boolean }) {
  return (
    <div>
      {a ? (
        <section>
          <LiveAnnouncer data-testid="a-announcer" />
        </section>
      ) : null}
      {b ? (
        <section>
          <LiveAnnouncer data-testid="b-announcer" />
        </section>
      ) : null}
      <section>
        <button type="button" data-testid="c-button">
          C
        </button>
      </section>
    </div>
  )
}

/** A part at the root and, in a section with a button, a host element that takes an open shadow root. */
export function HostPage({ root = true }: { root?: boolean }) {
  return (
    <div>
      {root ? <LiveAnnouncer data-testid="root-announcer" /> : null}
      <section>
        <button type="button" data-testid="page-button">
          Page
        </button>
        <div data-testid="host" />
      </section>
    </div>
  )
}

/** A part on the page and one in a native `<dialog>` that has not been opened. */
export function NativeModal() {
  return (
    <div>
      <main>
        <LiveAnnouncer data-testid="root-announcer" />
        <button type="button" data-testid="page-button">
          Page
        </button>
      </main>
      <dialog data-testid="dialog">
        <LiveAnnouncer data-testid="dialog-announcer" />
        <button type="button" data-testid="dialog-button">
          Save
        </button>
      </dialog>
    </div>
  )
}

/** A part at the root and a modal Dialog that is open and holds a button. */
export function WithModalDialog() {
  return (
    <div>
      <LiveAnnouncer data-testid="root-announcer" />
      <Dialog.Root defaultOpen modal>
        <Dialog.Portal>
          <Dialog.Popup data-testid="dialog">
            <Dialog.Title>Settings</Dialog.Title>
            <button type="button" data-testid="in-dialog">
              Save
            </button>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

/** The content rendered inside an open shadow root: a part and a button. */
export function ShadowContent() {
  return (
    <div>
      <LiveAnnouncer data-testid="shadow-announcer" />
      <button type="button" data-testid="shadow-button">
        In shadow
      </button>
    </div>
  )
}

/** An open shadow root on a host appended to `body`, and the container to render into. */
export function createShadowHost() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadowRoot.append(container)
  return { host, shadowRoot, container, remove: () => host.remove() }
}

/** The tag, attributes (the style as the engine serializes it), and children of an element, without the framework's comment anchors. */
export function snapshot(element: Element): unknown {
  return {
    tag: element.tagName,
    attributes: renderedAttributeNames(element)
      .toSorted()
      .map((name) => [
        name,
        name === 'style' ? (element as HTMLElement).style.cssText : element.getAttribute(name),
      ]),
    children: Array.from(element.children).map(snapshot),
    text: element.children.length === 0 ? element.textContent : null,
  }
}
