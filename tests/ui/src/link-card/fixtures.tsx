import * as React from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import { LinkCard } from '@base-ui/react/link-card'
import { act, screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'

export interface CardProps {
  rootProps?: Record<string, unknown>
  linkProps?: Record<string, unknown>
  linked?: boolean
  name?: string
  children?: React.ReactNode
}

/** A card with a Link, plain text on its surface, and whatever the test adds to it. */
export function Card(props: CardProps) {
  const { rootProps, linkProps, linked = true, name = '', children } = props
  return (
    <LinkCard.Root data-testid={`${name}card`} {...rootProps}>
      {linked ? (
        <h3>
          <LinkCard.Link data-testid={`${name}link`} href="#post" {...linkProps}>
            Title
          </LinkCard.Link>
        </h3>
      ) : null}
      <p data-testid={`${name}text`}>Selectable text on the surface of the card.</p>
      {children}
    </LinkCard.Root>
  )
}

export const byTestId = (id: string) => screen.getByTestId(id)
export const card = () => byTestId('card')
export const link = () => byTestId('link')
export const text = () => byTestId('text')

const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent

export const isWebKit =
  !isJSDOM && userAgent.includes('AppleWebKit') && !userAgent.includes('Chrome')

const apple = /Mac|iPhone|iPad/.test(typeof navigator === 'undefined' ? '' : navigator.platform)

/** WebKit follows a dispatched click in the same tab, so for these the part opens the tab itself. */
export const opensTabItself = (keys: MouseEventInit) =>
  isWebKit && Boolean(keys.shiftKey || (apple ? keys.metaKey : keys.ctrlKey))

export async function dispatch(element: EventTarget, type: string, init: MouseEventInit = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    detail: 1,
    ...init,
  })
  await act(async () => {
    element.dispatchEvent(event)
  })
  return event
}

/**
 * A press that goes down on one element and up on another: the browser sends its click to their
 * common ancestor, in the same task.
 */
export async function pressAcross(
  from: Element,
  to: Element,
  ancestor: Element,
  { type, button }: { type: string; button: number },
) {
  const init = { bubbles: true, cancelable: true, composed: true, detail: 1, button }
  await act(async () => {
    from.dispatchEvent(new MouseEvent('mousedown', init))
    to.dispatchEvent(new MouseEvent('mouseup', init))
    ancestor.dispatchEvent(new MouseEvent(type, init))
  })
}

export const click = (element: EventTarget, init: MouseEventInit = {}) =>
  dispatch(element, 'click', init)
export const middleClick = (element: EventTarget) => dispatch(element, 'auxclick', { button: 1 })

/**
 * Records every click that reaches the Link, after the handlers of the page, and then holds its
 * default: an untrusted click with a modifier would otherwise open a real tab or a download. A
 * WebKit click that the part opens itself is already held, and preventing it would stop the tab.
 */
export function useLinkClicks() {
  const clicks: MouseEvent[] = []
  const listener = (event: MouseEvent) => {
    const target = event.composedPath()[0] as Element
    if (target.closest?.('[data-slot="link-card-link"]')) {
      clicks.push(event)
      if (!opensTabItself(event)) {
        event.preventDefault()
      }
    }
  }
  beforeEach(() => {
    clicks.length = 0
    window.addEventListener('click', listener)
  })
  afterEach(() => {
    window.removeEventListener('click', listener)
  })
  return clicks
}

export function useOpenSpy() {
  const open = vi.fn()
  beforeEach(() => {
    open.mockReset()
    vi.spyOn(window, 'open').mockImplementation(open)
  })
  return open
}

// An adapter may put an empty text or comment node before the text.
const textOf = (element: Element) =>
  Array.from(element.childNodes).find(
    (node) => node.nodeType === 3 && node.textContent!.length > 3,
  )!

export async function select(anchor: Element, focus: Element = anchor) {
  await act(async () => {
    window.getSelection()!.setBaseAndExtent(textOf(anchor), 0, textOf(focus), 4)
  })
}

/** An open shadow root on a host appended to `body`, and the container to render into. */
export function createShadowHost() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadowRoot.append(container)
  return { shadowRoot, container, remove: () => host.remove() }
}

export function useCleanPage() {
  beforeEach(() => {
    window.getSelection()?.removeAllRanges()
  })
  afterEach(() => {
    window.getSelection()?.removeAllRanges()
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  })
}
