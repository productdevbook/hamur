import * as React from 'react'
import { Header } from '@base-ui/react/header'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { isJSDOM } from '#test-utils'
import { HEADER_CSS } from '../../../../packages/ui-core/src/header'
import { byTestId } from '../sticky/fixtures'

export { Header }
export {
  byTestId,
  createShadowHost,
  focusNow,
  laidOut,
  press,
  scrollElement,
  scrollPage,
  tap,
} from '../sticky/fixtures'
export { frames, realWait } from '../neutral/timing'

export const root = () => byTestId('header')
export const html = () => document.documentElement

export const variable = (element: HTMLElement, name: string) =>
  element.style.getPropertyValue(name).trim()

export const isHidden = (id: string) => byTestId(id).hasAttribute('data-hidden')
export const isCompact = (id: string) => byTestId(id).hasAttribute('data-compact')
export const shiftOf = (id: string) => variable(byTestId(id), '--header-row-shift')
export const topOf = (id: string) => Math.round(byTestId(id).getBoundingClientRect().top)
export const bottomOf = (id: string) => Math.round(byTestId(id).getBoundingClientRect().bottom)

/** The element a pointer at the middle of the page's width meets at `y`. */
export const hit = (y: number) => document.elementFromPoint(window.innerWidth / 2, y)!

export const styleElements = (within: Document | ShadowRoot, css: string = HEADER_CSS) =>
  Array.from(within.querySelectorAll('style')).filter((style) => style.textContent === css)

const LAYOUT = `
body { margin: 0; }
[data-slot='header'] { display: block; position: sticky; top: calc(var(--sticky-offset, 0px) - var(--header-static-height, 0px)); min-block-size: var(--header-expanded-height, 0px); pointer-events: none; margin: 0; padding: 0; z-index: 2; }
[data-slot='header'][data-position='fixed'] { position: fixed; left: 0; right: 0; }
[data-slot='header'][data-position='static'] { position: static; }
[data-slot='header-row'] { display: block; position: relative; box-sizing: border-box; margin: 0; padding: 0; pointer-events: auto; background: white; }
[data-slot='header-row']:not([data-scroll-policy='hide']) { z-index: 1; }
[data-slot='header-row'][data-shifted] { translate: 0 calc(-1 * var(--header-row-shift)); }
[data-animated] [data-slot='header-row'] { transition: translate 0.3s, height 0.3s; }
[data-height='30'] { height: 30px; }
[data-height='40'] { height: 40px; }
[data-height='60'] { height: 60px; }
[data-height='80'] { height: 80px; }
[data-height='80'][data-compact] { height: 50px; }
[data-row] { display: block; box-sizing: border-box; width: 100%; height: 40px; margin: 0; padding: 0; }
[data-banner] { display: block; position: sticky; top: var(--sticky-offset, 0px); height: 40px; background: white; z-index: 3; }
[data-aside] { position: fixed; right: 0; bottom: 0; }
[data-scroller] { overflow: auto; height: 300px; position: relative; }
`

/** The fixtures' CSS, in the document; the page is scrolled back and unhashed after each test. */
export function useHeaderLayout() {
  let sheet: HTMLStyleElement
  beforeAll(() => {
    sheet = document.createElement('style')
    sheet.textContent = LAYOUT
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet.remove()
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

export function rows(count: number, prefix = 'row') {
  return Array.from({ length: count }, (_, index) => (
    <button type="button" data-row="" data-testid={`${prefix}-${index}`} key={index}>
      {prefix} {index}
    </button>
  ))
}

export function Content({ before = 30, after = 60 }: { before?: number; after?: number }) {
  return (
    <main>
      {rows(before)}
      <h2 id="header-target" data-testid="target" data-row="">
        Target
      </h2>
      {rows(after, 'after')}
    </main>
  )
}

export interface PageProps {
  inScroller?: boolean
  banner?: boolean
  departments?: boolean
  before?: number
  after?: number
  headerProps?: Record<string, any>
  utilityProps?: Record<string, any>
  /** More of the utility Row's controls. */
  utilityExtra?: React.ReactNode
  mainProps?: Record<string, any>
  /** More of the main Row's controls. */
  extra?: React.ReactNode
  departmentsProps?: Record<string, any>
}

/** A shop header: a static utility Row (30px), a sticky main Row (60px) and a hide Row (40px). */
export function Page(props: PageProps) {
  const { headerProps = {}, utilityProps = {}, mainProps = {}, departmentsProps = {} } = props
  const page = (
    <div data-testid="frame">
      {props.banner ? (
        <div data-banner="" data-testid="banner">
          Announcement
        </div>
      ) : null}
      <Header.Root data-testid="header" {...headerProps}>
        <Header.Row data-testid="utility" data-height="30" scrollPolicy="static" {...utilityProps}>
          <button type="button" data-testid="language">
            Language
          </button>
          {props.utilityExtra}
        </Header.Row>
        <Header.Row data-testid="main" data-height="60" {...mainProps}>
          <a href="#header-target" data-testid="jump">
            Jump
          </a>
          <input data-testid="search" aria-label="Search" />
          {props.extra}
        </Header.Row>
        {props.departments === false ? null : (
          <Header.Row
            data-testid="departments"
            data-height="40"
            scrollPolicy="hide"
            {...departmentsProps}
          >
            <button type="button" data-testid="deals">
              Deals
            </button>
          </Header.Row>
        )}
      </Header.Root>
      <button type="button" data-aside="" data-testid="outside">
        Outside
      </button>
      <Content before={props.before} after={props.after} />
    </div>
  )
  return props.inScroller ? (
    <div data-testid="scroller" data-scroller="">
      {page}
    </div>
  ) : (
    page
  )
}

export interface RowSpec {
  policy: 'sticky' | 'static' | 'hide' | 'compact'
  props?: Record<string, any>
  children?: React.ReactNode
}

/** Rows of 40px (a compact one of 80px, 50px compact), `row-a` first. */
export function Rows(props: {
  specs: RowSpec[]
  headerProps?: Record<string, any>
  before?: number
  after?: number
}) {
  return (
    <div>
      <button type="button" data-aside="" data-testid="first">
        First
      </button>
      <Header.Root data-testid="header" {...props.headerProps}>
        {props.specs.map((spec, index) => {
          const id = ['row-a', 'row-b', 'row-c'][index]
          return (
            <Header.Row
              key={id}
              data-testid={id}
              data-height={spec.policy === 'compact' ? '80' : '40'}
              scrollPolicy={spec.policy}
              {...spec.props}
            >
              <button type="button" data-testid={`${id}-button`}>
                {id}
              </button>
              {spec.children}
            </Header.Row>
          )
        })}
      </Header.Root>
      <Content before={props.before} after={props.after} />
    </div>
  )
}
