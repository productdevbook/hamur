import * as React from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import * as SkipNavLinkModule from '@base-ui/react/skip-nav-link'
import { fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Skip Nav Link suite. Upstream has no skip link part: decision 78
 * (`docs/design/log/skip-nav-link.md`, rows 1 to 31) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `SkipNavLink`, and the suite skips (`ported`) instead of failing to link.
 */
const namespace = SkipNavLinkModule as Record<string, any>

export const SkipNavLink = namespace.SkipNavLink
export const ported = SkipNavLink != null

/** Decision 77 row 5, in its order: what the part writes while it is not revealed (row 8). */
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

export const byTestId = (id: string) => screen.getByTestId(id)
export const link = () => screen.getByTestId('skip')
export const main = () => screen.getByTestId('main')

/** A click the browser would follow, reported instead of followed: was it `preventDefault`ed by the end of its dispatch? */
export async function clickOutcome(element: Element, init: MouseEventInit = {}) {
  let prevented = false
  const listener = (event: Event) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  window.addEventListener('click', listener)
  try {
    await fireEvent.click(element, init)
  } finally {
    window.removeEventListener('click', listener)
  }
  return { prevented }
}

/** Resets the hash a followed link leaves behind. */
export function resetHash() {
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}

/** Whether `focus({ focusVisible })` reads its option (Chromium 145 and later). */
export function supportsFocusVisibleOption() {
  let read = false
  document.createElement('div').focus({
    get focusVisible() {
      read = true
      return false
    },
  } as FocusOptions)
  return read
}

/** Spies on `Element.prototype.scrollIntoView` for the test and calls through when the engine has one (jsdom has none). */
export function useScrollIntoViewSpy() {
  const spy = vi.fn()
  let restore: (() => void) | undefined
  beforeEach(() => {
    spy.mockReset()
    const proto = Element.prototype as any
    const had = 'scrollIntoView' in proto
    const original = proto.scrollIntoView
    proto.scrollIntoView = function scrollIntoView(this: Element, ...args: unknown[]) {
      spy.apply(this, args)
      return original?.apply(this, args)
    }
    restore = () => {
      if (had) {
        proto.scrollIntoView = original
      } else {
        Reflect.deleteProperty(proto, 'scrollIntoView')
      }
    }
  })
  afterEach(() => restore?.())
  return spy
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

/** The page frame: the part first, a header with three links, a `main` with its `h1` and a link inside. */
export function Page({ linkProps = {} }: { linkProps?: Record<string, any> }) {
  return (
    <div>
      <SkipNavLink data-testid="skip" {...linkProps}>
        Skip to main content
      </SkipNavLink>
      <header>
        <nav>
          <a href="/home" data-testid="nav-1">
            Home
          </a>
          <a href="/docs" data-testid="nav-2">
            Docs
          </a>
          <a href="/about" data-testid="nav-3">
            About
          </a>
        </nav>
      </header>
      <main id="main-content" data-testid="main">
        <h1>Title</h1>
        <a href="/x" data-testid="inside">
          Inside
        </a>
      </main>
    </div>
  )
}

/** The part alone, for a target the page does not have. */
export function Bare({ linkProps = {} }: { linkProps?: Record<string, any> }) {
  return (
    <div>
      <SkipNavLink data-testid="skip" {...linkProps}>
        Skip to main content
      </SkipNavLink>
    </div>
  )
}

/** The part and one target of the given kind, with the id `id`. */
export function Frame({
  kind,
  id = 'main-content',
  linkProps = {},
}: {
  kind: 'heading' | 'input' | 'disabled'
  id?: string
  linkProps?: Record<string, any>
}) {
  return (
    <div>
      <SkipNavLink data-testid="skip" {...linkProps}>
        Skip to main content
      </SkipNavLink>
      {kind === 'heading' ? (
        <h1 id={id} tabIndex={-1} data-testid="target">
          Title
        </h1>
      ) : null}
      {kind === 'input' ? <input id={id} aria-label="Search" data-testid="target" /> : null}
      {kind === 'disabled' ? (
        <button type="button" id={id} disabled data-testid="target">
          Stuck
        </button>
      ) : null}
      <a href="/elsewhere" data-testid="elsewhere">
        Elsewhere
      </a>
    </div>
  )
}

/** A target that is not there yet (`none`), a `main`, or another element with the same id. */
export function Late({ target }: { target: 'none' | 'main' | 'section' }) {
  return (
    <div>
      <SkipNavLink data-testid="skip">Skip to main content</SkipNavLink>
      {target === 'main' ? (
        <main id="main-content" data-testid="main">
          <h1>First</h1>
        </main>
      ) : null}
      {target === 'section' ? (
        <section id="main-content" data-testid="main">
          <h1>Second</h1>
        </section>
      ) : null}
    </div>
  )
}

/** Two parts, one for the `main` and one for the search field. */
export function Two() {
  return (
    <div>
      <SkipNavLink data-testid="skip">Skip to main content</SkipNavLink>
      <SkipNavLink data-testid="skip-search" targetId="search">
        Skip to search
      </SkipNavLink>
      <input id="search" aria-label="Search" data-testid="search" />
      <main id="main-content" data-testid="main">
        <h1>Title</h1>
      </main>
    </div>
  )
}

/** A sticky 64 px header and a `main` after 2000 px of content; `margin` gives the `main` a `scroll-margin-top` of 64 px. */
export function Scrolling({ margin }: { margin: boolean }) {
  return (
    <div>
      <SkipNavLink data-testid="skip">Skip to main content</SkipNavLink>
      <header
        data-testid="header"
        style={{ position: 'sticky', top: '0px', height: '64px', background: 'white' }}
      >
        Header
      </header>
      <div style={{ height: '2000px' }} />
      <main
        id="main-content"
        data-testid="main"
        style={margin ? { height: '3000px', scrollMarginTop: '64px' } : { height: '3000px' }}
      >
        <h1>Title</h1>
        <a href="/x" data-testid="inside">
          Inside
        </a>
      </main>
    </div>
  )
}
