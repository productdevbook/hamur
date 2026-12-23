import * as React from 'react'
import { afterEach, beforeEach } from 'vitest'
import { TableOfContents } from '@base-ui/react/table-of-contents'
import { isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { frames, realWait, settle } from '../neutral/timing'

export { TableOfContents }
export { realWait, settle } from '../neutral/timing'

export const PORT = 400
/** Longer than the quiet time after which a scroll has settled, twice over. */
export const QUIET = 350

export interface SectionSpec {
  id: string
  height: number
}

export const SECTIONS: SectionSpec[] = [
  { id: 'one', height: 600 },
  { id: 'two', height: 800 },
  { id: 'three', height: 800 },
  { id: 'four', height: 100 },
]
export const END = 1900

/** Three short sections at the end: a jump to any of them ends at `SHORT_END`. */
export const SHORT_TAIL: SectionSpec[] = [
  { id: 'one', height: 600 },
  { id: 'two', height: 100 },
  { id: 'three', height: 100 },
  { id: 'four', height: 100 },
]
export const SHORT_END = 500

const CSS = `
[data-scroller] { position: relative; overflow-y: auto; height: 400px; }
[data-section] { display: flow-root; box-sizing: border-box; }
[data-section] h2 { margin: 0; height: 30px; font-size: 16px; }
[data-box] { display: block; overflow-y: auto; height: 60px; }
[data-box] ul, [data-box] li { margin: 0; padding: 0; list-style: none; }
[data-box] a { display: block; height: 30px; }
[data-native] { scroll-target-group: auto; }
[data-flow] { overflow-anchor: none; }
[data-flow] [data-slot^='table-of-contents'] { display: block; margin: 0; padding: 0; }
[data-flow] a[href][data-slot] { width: 160px; font: 16px/20px monospace; }
[data-flow] a[data-slot][data-active] { letter-spacing: 3px; }
[data-page] { margin: 0; }
[data-layer] { display: block; position: sticky; top: var(--sticky-offset, 0px); height: 60px; background: white; }
`

export interface TocProps {
  ids?: string[]
  rootProps?: Record<string, any>
  linkProps?: Record<string, any>
}

export function Toc(props: TocProps) {
  const { ids = SECTIONS.map((section) => section.id), rootProps, linkProps } = props
  return (
    <TableOfContents.Root data-testid="root" {...rootProps}>
      <TableOfContents.List data-testid="list">
        {ids.map((id) => (
          <TableOfContents.Item key={id} data-testid={`item-${id}`}>
            <TableOfContents.Link data-testid={`link-${id}`} href={`#${id}`} {...linkProps}>
              {id}
            </TableOfContents.Link>
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents.Root>
  )
}

export function Sections({ sections = SECTIONS }: { sections?: SectionSpec[] }) {
  return sections.map((section) => (
    <div key={section.id} data-section="" style={{ height: `${section.height}px` }}>
      <h2 id={section.id} data-testid={`heading-${section.id}`}>
        {section.id}
      </h2>
      <a href="#none" data-testid={`inside-${section.id}`}>
        More on {section.id}
      </a>
    </div>
  ))
}

export interface DocProps extends TocProps {
  sections?: SectionSpec[]
}

/** The list above a 400 px scroll container holding the sections. */
export function Doc(props: DocProps) {
  const { sections = SECTIONS, ids = sections.map((section) => section.id) } = props
  return (
    <div>
      <Toc ids={ids} rootProps={props.rootProps} linkProps={props.linkProps} />
      <div data-testid="scroller" data-scroller="">
        <Sections sections={sections} />
      </div>
    </div>
  )
}

export const byTestId = <E extends HTMLElement = HTMLElement>(id: string) =>
  screen.getByTestId(id) as E
export const root = () => byTestId('root')
export const scroller = () => byTestId('scroller')
export const item = (id: string) => byTestId(`item-${id}`)
export const link = (id: string) => byTestId<HTMLAnchorElement>(`link-${id}`)
export const heading = (id: string) => byTestId(`heading-${id}`)

/** The sections whose Link is the current location. */
export const current = (scope: ParentNode = document) =>
  Array.from(scope.querySelectorAll('a[aria-current="location"]'), (element) =>
    element.getAttribute('href')!.replace(/^.*#/, ''),
  )

export async function laidOut() {
  await settle()
  await frames(3)
}

/** Past the settling of a jump: a pinned section is released by the next scroll only from here. */
export async function quiet() {
  // jsdom defines `onscrollend` and never fires it.
  if (isJSDOM) {
    document.querySelector('[data-scroller]')?.dispatchEvent(new Event('scrollend'))
  }
  await realWait(QUIET)
  await laidOut()
}

export async function scrollTo(top: number, element: HTMLElement = scroller()) {
  await act(async () => {
    element.scrollTop = top
    if (isJSDOM) {
      element.dispatchEvent(new Event('scroll'))
    }
  })
  await laidOut()
}

export async function dispatch(target: EventTarget, event: Event) {
  await act(async () => {
    target.dispatchEvent(event)
  })
  await laidOut()
}

/** A click that is not followed: the listener on `window` stops the browser after the part. */
export async function clickUnfollowed(element: Element, init: MouseEventInit = {}) {
  const stop = (event: Event) => event.preventDefault()
  window.addEventListener('click', stop)
  try {
    await dispatch(
      element,
      new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ...init }),
    )
  } finally {
    window.removeEventListener('click', stop)
  }
}

export function createShadowHost() {
  const host = document.createElement('div')
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const sheet = document.createElement('style')
  sheet.textContent = CSS
  const container = document.createElement('div')
  shadowRoot.append(sheet, container)
  document.body.append(host)
  return { shadowRoot, container, remove: () => host.remove() }
}

/**
 * The fixtures' CSS. jsdom has no layout: a scroll container's sizes and the places of what is in
 * it come from the inline heights of its sections, and 30 px for each Link of a `data-box`.
 */
export function useSectionLayout() {
  let sheet: HTMLStyleElement
  let restore = () => {}
  beforeEach(() => {
    sheet = document.createElement('style')
    sheet.textContent = CSS
    document.head.append(sheet)
    if (isJSDOM) {
      restore = stubLayout()
    }
  })
  afterEach(async () => {
    restore()
    sheet.remove()
    if (!isJSDOM) {
      window.scrollTo(0, 0)
    }
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  })
}

function stubLayout() {
  const tops = new WeakMap<Element, number>()
  const isPort = (element: Element) =>
    element.hasAttribute('data-scroller') || element.hasAttribute('data-box')
  const heightOf = (element: Element) =>
    element.hasAttribute('data-box')
      ? 60
      : element.hasAttribute('data-scroller')
        ? PORT
        : parseFloat((element as HTMLElement).style.height) || 30
  const contentOf = (element: Element) =>
    element.hasAttribute('data-box')
      ? element.querySelectorAll('a').length * 30
      : Array.from(element.children).reduce((sum, child) => sum + heightOf(child), 0)
  const offsetOf = (element: Element, port: Element) => {
    if (port.hasAttribute('data-box')) {
      return Array.from(port.querySelectorAll('a')).indexOf(element as HTMLAnchorElement) * 30
    }
    let offset = 0
    let node = element
    while (node.parentElement && node.parentElement !== port) {
      node = node.parentElement
    }
    for (let each = node.previousElementSibling; each; each = each.previousElementSibling) {
      offset += heightOf(each)
    }
    return offset
  }
  const originalRect = Element.prototype.getBoundingClientRect
  const stubs: Record<string, PropertyDescriptor> = {
    getBoundingClientRect: {
      value(this: Element) {
        const port = this.parentElement?.closest('[data-scroller], [data-box]')
        if (!isPort(this) && !port) {
          return originalRect.call(this)
        }
        const height = isPort(this) ? heightOf(this) : 30
        const top = isPort(this) ? 0 : offsetOf(this, port!) - (tops.get(port!) ?? 0)
        return { top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top }
      },
    },
    clientHeight: {
      get(this: Element) {
        return isPort(this) ? heightOf(this) : 0
      },
    },
    scrollHeight: {
      get(this: Element) {
        return isPort(this) ? contentOf(this) : 0
      },
    },
    scrollTop: {
      get(this: Element) {
        return tops.get(this) ?? 0
      },
      set(this: Element, top: number) {
        const max = isPort(this) ? Math.max(0, contentOf(this) - heightOf(this)) : 0
        tops.set(this, Math.max(0, Math.min(max, top)))
      },
    },
  }
  for (const [name, descriptor] of Object.entries(stubs)) {
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...descriptor })
  }
  return () => {
    for (const name of Object.keys(stubs)) {
      delete (HTMLElement.prototype as any)[name]
    }
  }
}
