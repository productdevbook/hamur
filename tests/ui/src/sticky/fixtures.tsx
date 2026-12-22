import * as React from 'react'
import { Popover } from '@base-ui/react/popover'
import { Sticky } from '@base-ui/react/sticky'
import { STICKY_CSS } from '../../../../packages/ui-core/src/sticky'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { frames, settle } from '../neutral/timing'

export { Sticky }
export { frames, realWait, settle } from '../neutral/timing'

export const BANNER = 40
export const HEADER = 60
export const BAR = 50
export const ROW = 40
export const SCROLLER = 300
export const TOP = BANNER + HEADER

export const byTestId = <E extends HTMLElement = HTMLElement>(id: string) =>
  screen.getByTestId(id) as E

export const banner = () => byTestId('layer-banner')
export const header = () => byTestId('layer-header')
export const bar = () => byTestId('layer-bar')
export const scroller = () => byTestId('scroller')
export const html = () => document.documentElement

export const variable = (element: HTMLElement, name: string) =>
  element.style.getPropertyValue(name).trim()

export const covered = (element: HTMLElement = html()) => [
  variable(element, '--sticky-offset-top'),
  variable(element, '--sticky-offset-bottom'),
]

export const padding = (element: HTMLElement = html()) => {
  const style = getComputedStyle(element)
  return [style.scrollPaddingTop, style.scrollPaddingBottom]
}

export const hiddenMarks = (element: Element) => [
  element.hasAttribute('data-hidden'),
  element.hasAttribute('inert'),
]

export const styleElements = (root: Document | ShadowRoot = document) =>
  Array.from(root.querySelectorAll('style')).filter((style) => style.textContent === STICKY_CSS)

const LAYOUT = `
body { margin: 0; }
[data-layer] { display: block; position: sticky; top: var(--sticky-offset, 0px); box-sizing: border-box; margin: 0; padding: 0; background: white; z-index: 1; }
[data-layer][data-side='bottom'] { top: auto; bottom: var(--sticky-offset, 0px); }
[data-layer][data-position='fixed'] { position: fixed; }
[data-layer][data-position='static'] { position: static; }
[data-layer][data-inset='-20'] { top: -20px; }
[data-layer][data-height='20'] { height: 20px; }
[data-layer][data-height='40'] { height: 40px; }
[data-layer][data-height='50'] { height: 50px; }
[data-layer][data-height='60'] { height: 60px; }
[data-layer][data-height='80'] { height: 80px; }
[data-layer][data-height='400'] { height: 400px; }
[data-layer][data-hidden]:not([data-shown]) { visibility: hidden; }
[data-layer][data-moving] { transition: top 0.2s; }
[data-layer][data-fill] { max-height: var(--sticky-available-height); overflow: auto; }
[data-row] { display: block; box-sizing: border-box; width: 100%; height: 40px; margin: 0; padding: 0; }
[data-scroller] { overflow: auto; height: 300px; position: relative; }
[data-scroller='tall'] { height: 500px; }
[data-spacer] { height: 3000px; }
[data-layer][data-clamped][data-overflowing] { max-height: var(--sticky-available-height); overflow: auto; }
[data-entering] { transform-origin: 0 0; animation: sticky-enter 0.4s linear; }
[data-entering='nothing'] { animation-name: sticky-enter-nothing; }
@keyframes sticky-enter { from { transform: scale(0.5); } }
@keyframes sticky-enter-nothing { from { transform: scale(0); } }
.vt-row { box-sizing: border-box; height: 40px; margin: 0; }
`

/** The fixtures' CSS, in the document; the page is scrolled back and unhashed after each test. */
export function useStickyLayout() {
  let sheet: HTMLStyleElement | null = null
  beforeAll(() => {
    sheet = createLayoutSheet()
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet?.remove()
  })
  afterEach(() => {
    if (!isJSDOM) {
      window.scrollTo(0, 0)
    }
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    html().removeAttribute('style')
  })
}

function createLayoutSheet() {
  const sheet = document.createElement('style')
  sheet.textContent = LAYOUT
  return sheet
}

/** An open shadow root with the fixtures' CSS, and the container to render into. */
export function createShadowHost() {
  const host = document.createElement('div')
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadowRoot.append(createLayoutSheet(), container)
  document.body.append(host)
  return {
    shadowRoot,
    container,
    find: <E extends HTMLElement = HTMLElement>(id: string) =>
      shadowRoot.querySelector(`[data-testid="${id}"]`) as E,
    remove: () => host.remove(),
  }
}

/** The measure after a render: a microtask, then what a scroll or a resize delivers in a frame. */
export async function laidOut() {
  await settle()
  await frames(3)
}

export async function scrollPage(top: number) {
  await act(async () => {
    window.scrollTo(0, top)
  })
  await laidOut()
}

export async function scrollElement(element: HTMLElement, top: number) {
  await act(async () => {
    element.scrollTop = top
  })
  await laidOut()
}

async function pointAt(command: 'pressAt' | 'tapAt', element: Element) {
  const { commands } = await import('vitest/browser')
  const rect = element.getBoundingClientRect()
  await act(async () => {
    await commands[command](
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
      window.innerWidth,
    )
  })
  await laidOut()
}

/** A real press on the middle of `element`, where it is: nothing scrolls it into view first. */
export const press = (element: Element) => pointAt('pressAt', element)

/** A real tap there, in Chromium only. */
export const tap = (element: Element) => pointAt('tapAt', element)

export async function focusNow(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
  await laidOut()
}

export function rows(count: number, prefix = 'row') {
  return Array.from({ length: count }, (_, index) => (
    <button type="button" data-row="" data-testid={`${prefix}-${index}`} key={index}>
      {prefix} {index}
    </button>
  ))
}

export interface PageProps {
  inScroller?: boolean
  banner?: boolean
  bar?: boolean
  before?: number
  after?: number
  bannerProps?: Record<string, any>
  headerProps?: Record<string, any>
  barProps?: Record<string, any>
}

/** A banner and a header above rows and an anchor target, and a bar below them. */
export function Page(props: PageProps) {
  const {
    inScroller = false,
    before = 30,
    after = 30,
    bannerProps = {},
    headerProps = {},
    barProps = {},
  } = props
  const page = (
    <div data-testid="frame">
      {props.banner === false ? null : (
        <Sticky data-testid="layer-banner" data-layer="" data-height="40" {...bannerProps}>
          Announcement
        </Sticky>
      )}
      <Sticky data-testid="layer-header" data-layer="" data-height="60" {...headerProps}>
        <a href="#sticky-target" data-testid="jump">
          Jump
        </a>
        <input data-testid="search" aria-label="Search" />
      </Sticky>
      <main>
        {rows(before)}
        <h2 id="sticky-target" data-testid="target" data-row="">
          Target
        </h2>
        {rows(after, 'after')}
      </main>
      {props.bar ? (
        <Sticky side="bottom" data-testid="layer-bar" data-layer="" data-height="50" {...barProps}>
          <button type="button" data-testid="bar-button">
            Add to cart
          </button>
        </Sticky>
      ) : null}
    </div>
  )
  return inScroller ? (
    <div data-testid="scroller" data-scroller="">
      {page}
    </div>
  ) : (
    page
  )
}

/** A section heading-like layer inside a short section, so its containing block releases it. */
export function Section() {
  return (
    <div data-testid="scroller" data-scroller="">
      <div style={{ height: '200px' }}>
        <Sticky data-testid="layer-header" data-layer="" data-height="60">
          Heading
        </Sticky>
      </div>
      <div data-spacer="" />
    </div>
  )
}

export interface RevealProps {
  inScroller?: boolean
  target?: boolean
  revealTarget?: Element | null | (() => Element | null)
  omit?: boolean
  barProps?: Record<string, any>
}

/** A header, a buy button far down, and a bar that repeats it. */
export function Reveal(props: RevealProps) {
  const {
    inScroller = false,
    target = true,
    revealTarget = () => document.querySelector('[data-testid="buy"]'),
    barProps = {},
  } = props
  const reveal = props.omit ? {} : { revealTarget }
  const page = (
    <div>
      <Sticky data-testid="layer-header" data-layer="" data-height="60">
        <input data-testid="search" aria-label="Search" />
      </Sticky>
      <main>
        {rows(30)}
        {target ? (
          <button type="button" data-row="" data-testid="buy">
            Buy now
          </button>
        ) : null}
        {rows(40, 'after')}
      </main>
      <Sticky
        side="bottom"
        data-testid="layer-bar"
        data-layer=""
        data-height="50"
        {...reveal}
        {...barProps}
      >
        <button type="button" data-testid="bar-button">
          Buy now
        </button>
      </Sticky>
    </div>
  )
  return inScroller ? (
    <div data-testid="scroller" data-scroller="">
      {page}
    </div>
  ) : (
    page
  )
}

export function BackToTop({ inside = false }: { inside?: boolean }) {
  return (
    <div>
      <h1 id="sticky-top" data-testid="top" data-row="">
        Title
      </h1>
      <main>{rows(60)}</main>
      <Sticky
        side="bottom"
        stack={false}
        revealTarget={() => document.querySelector('[data-testid="top"]')}
        data-testid="layer-bar"
        data-layer=""
        data-position="fixed"
        data-height="50"
        {...(inside ? {} : { render: <a href="#sticky-top" /> })}
      >
        {inside ? <a href="#sticky-top">Back to top</a> : 'Back to top'}
      </Sticky>
    </div>
  )
}

/** A page with a header and, far enough down to be clear of it, a scroller with its own layer. */
export function Nested() {
  return (
    <div>
      <Sticky data-testid="layer-header" data-layer="" data-height="60">
        <input data-testid="search" aria-label="Search" />
      </Sticky>
      <div style={{ height: '100px' }} />
      <div data-testid="scroller" data-scroller="">
        <Sticky data-testid="layer-inner" data-layer="" data-height="40">
          <input data-testid="inner-search" aria-label="Filter" />
        </Sticky>
        {rows(30, 'inner')}
      </div>
      {rows(30)}
    </div>
  )
}

export function WithPopover({ triggerHeight }: { triggerHeight?: string }) {
  return (
    <div>
      <Sticky data-testid="layer-header" data-layer="" data-height="60">
        <Popover.Root>
          <Popover.Trigger data-testid="trigger" style={{ height: triggerHeight }}>
            Filters
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">
                <input data-testid="popup-input" aria-label="Name" />
                <a href="#sticky-target" data-testid="popup-jump">
                  Jump
                </a>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </Sticky>
      <main>
        {rows(30)}
        <h2 id="sticky-target" data-testid="target" data-row="">
          Target
        </h2>
        {rows(30, 'after')}
      </main>
    </div>
  )
}

export function Growing({ long = false }: { long?: boolean }) {
  return (
    <div data-testid="scroller" data-scroller="">
      <div data-testid="content" style={{ height: long ? '2000px' : '50px' }} />
      <Sticky side="bottom" data-testid="layer-bar" data-layer="" data-height="50" />
    </div>
  )
}

/** A scroller in a popup that grows to its size, with layers below some content. */
export function Entering({ from }: { from: string }) {
  return (
    <div data-testid="entering" data-entering={from}>
      <div data-testid="scroller" data-scroller="">
        <div style={{ height: '120px' }} />
        <Sticky data-testid="layer-banner" data-layer="" data-height="40" />
        <Sticky data-testid="layer-header" data-layer="" data-height="60" />
        <div data-spacer="" />
      </div>
    </div>
  )
}

export function Column({ headerHeight = '40' }: { headerHeight?: string }) {
  return (
    <div>
      <Sticky data-testid="layer-header" data-layer="" data-height={headerHeight} />
      <Sticky data-testid="column" data-layer="" data-fill="" stack={false}>
        <div data-spacer="" />
      </Sticky>
      <div data-spacer="" />
    </div>
  )
}
