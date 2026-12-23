import * as React from 'react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { DrillDownMenu } from '@base-ui/react/drill-down-menu'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'

/**
 * Shared by the DrillDownMenu suite. Upstream has no drill-down: the suite is the spec.
 *
 * Elements are found by `data-testid`: `root`, `viewport`, then `level-`, `back-`, `title-`, `list-`,
 * `trigger-` and `link-` followed by a name. The root Level (`level-root`) holds the Triggers `men`,
 * `sale` and `men-again` (a second one for `men`) and the links `women` and `kids`; the Level `men`
 * holds the link `all-men` and the Trigger `shoes`; the Levels `shoes` and `sale` one link each.
 */

export const HEIGHT_VARIABLE = '--drill-down-menu-height'

export type LevelName = 'root' | 'men' | 'shoes' | 'sale'

export const LEVELS: LevelName[] = ['root', 'men', 'shoes', 'sale']

export interface MenuProps {
  rootProps?: Record<string, any>
  /** What the Level `men` renders: all of it, without a Title, without Title and Back, nothing, or no Level. */
  men?: 'full' | 'no-title' | 'bare' | 'empty' | 'gone'
  /** Whether the root Level has its first `men` Trigger. */
  menTrigger?: boolean
  /** Whether the Level `men` has its `shoes` Trigger. */
  shoesTrigger?: boolean
  /** Props of every Back. */
  backProps?: Record<string, any>
  /** The text of the Back of `men`; `null` leaves it with none. */
  backText?: string | null
  titleProps?: Record<string, any>
  triggerProps?: Record<string, any>
  linkProps?: Record<string, any>
  levelProps?: Partial<Record<LevelName, Record<string, any>>>
  /** Appended to the List of the Level `men`. */
  children?: React.ReactNode
}

function TriggerRow(props: { name: string; value?: string; extra?: Record<string, any> }) {
  return (
    <DrillDownMenu.Item>
      <DrillDownMenu.Trigger
        data-testid={`trigger-${props.name}`}
        value={props.value ?? props.name}
        {...props.extra}
      >
        {props.name}
      </DrillDownMenu.Trigger>
    </DrillDownMenu.Item>
  )
}

function LinkRow(props: { name: string; extra?: Record<string, any> }) {
  return (
    <DrillDownMenu.Item data-testid={`item-${props.name}`}>
      <DrillDownMenu.Link
        data-testid={`link-${props.name}`}
        href={`#${props.name}`}
        {...props.extra}
      >
        {props.name}
      </DrillDownMenu.Link>
    </DrillDownMenu.Item>
  )
}

export function Menu(props: MenuProps) {
  const { men = 'full', menTrigger = true, shoesTrigger = true, backText = 'Departments' } = props
  const level = (name: LevelName) => ({
    'data-testid': `level-${name}`,
    ...props.levelProps?.[name],
  })
  const header = (name: LevelName, back: string | null, title: boolean, hasBack = true) => [
    hasBack ? (
      <DrillDownMenu.Back key="back" data-testid={`back-${name}`} {...props.backProps}>
        {back}
      </DrillDownMenu.Back>
    ) : null,
    title ? (
      <DrillDownMenu.Title key="title" data-testid={`title-${name}`} {...props.titleProps}>
        {name}
      </DrillDownMenu.Title>
    ) : null,
  ]
  return (
    <DrillDownMenu.Root data-testid="root" aria-label="All departments" {...props.rootProps}>
      <DrillDownMenu.Viewport data-testid="viewport">
        <DrillDownMenu.Level key="root" {...level('root')}>
          <DrillDownMenu.List data-testid="list-root">
            {menTrigger ? <TriggerRow name="men" extra={props.triggerProps} /> : null}
            <TriggerRow name="sale" />
            <TriggerRow name="men-again" value="men" />
            <LinkRow name="women" extra={props.linkProps} />
            <LinkRow name="kids" />
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
        {men === 'gone' ? null : (
          <DrillDownMenu.Level key="men" value="men" {...level('men')}>
            {men === 'empty' ? null : (
              <React.Fragment>
                {header('men', backText, men === 'full', men !== 'bare')}
                <DrillDownMenu.List data-testid="list-men">
                  <LinkRow name="all-men" />
                  {shoesTrigger ? <TriggerRow name="shoes" /> : null}
                  {props.children}
                </DrillDownMenu.List>
              </React.Fragment>
            )}
          </DrillDownMenu.Level>
        )}
        <DrillDownMenu.Level key="shoes" value="shoes" {...level('shoes')}>
          {header('shoes', 'men', true)}
          <DrillDownMenu.List data-testid="list-shoes">
            <LinkRow name="all-shoes" />
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
        <DrillDownMenu.Level key="sale" value="sale" {...level('sale')}>
          {header('sale', 'Departments', true)}
          <DrillDownMenu.List data-testid="list-sale">
            <LinkRow name="all-sale" />
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
      </DrillDownMenu.Viewport>
    </DrillDownMenu.Root>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const viewport = () => byTestId('viewport')
export const level = (name: LevelName) => byTestId(`level-${name}`)
export const back = (name: LevelName) => byTestId(`back-${name}`)
export const title = (name: LevelName) => byTestId(`title-${name}`)
export const list = (name: LevelName) => byTestId(`list-${name}`)
export const trigger = (name: string) => byTestId(`trigger-${name}`)
export const link = (name: string) => byTestId(`link-${name}`)

export const positionOf = (element: Element) =>
  ['data-active', 'data-behind', 'data-ahead'].filter((name) => element.hasAttribute(name)).join()

/** Where each Level sits, as `data-active`, `data-behind` or `data-ahead` without the prefix. */
export const positions = (within: ParentNode = document) =>
  Object.fromEntries(
    LEVELS.map((name) => [
      name,
      positionOf(within.querySelector(`[data-testid="level-${name}"]`)!).replace('data-', ''),
    ]),
  )

/** The names of the Levels without `inert`. */
export const live = (within: ParentNode = document) =>
  LEVELS.filter(
    (name) => !within.querySelector(`[data-testid="level-${name}"]`)!.hasAttribute('inert'),
  )

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A `keydown` on the element; resolves to whether it was left unprevented. */
export async function press(element: Element, key: string, init: Record<string, unknown> = {}) {
  return (await fireEvent.keyDown(element, { key, ...init })) as boolean
}

export const heightVariable = () => viewport().style.getPropertyValue(HEIGHT_VARIABLE)

const observers = new Set<() => void>()
const restores: Array<() => void> = []

/**
 * jsdom has no layout and no `ResizeObserver`: an element's `offsetHeight` is its inline height and
 * `resizeLevel` runs the callbacks of the observers. In the browsers both are the browser's.
 */
export function mockLayout() {
  if (!isJSDOM) {
    return
  }
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return parseFloat(this.style.height) || 0
    },
  })
  class Observer {
    constructor(private callback: () => void) {}
    observe() {
      observers.add(this.callback)
    }
    disconnect() {
      observers.delete(this.callback)
    }
    unobserve() {}
  }
  vi.stubGlobal('ResizeObserver', Observer)
  restores.push(() => {
    vi.unstubAllGlobals()
    observers.clear()
    if (original) {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', original)
    } else {
      delete (HTMLElement.prototype as any).offsetHeight
    }
  })
}

export async function resizeLevel(name: LevelName, height: number) {
  level(name).style.height = `${height}px`
  if (isJSDOM) {
    await act(() => {
      for (const callback of observers) {
        callback()
      }
    })
  }
}

afterEach(() => {
  while (restores.length) {
    restores.pop()!()
  }
})

export const SLIDE = 200

/**
 * What the example CSS has to do, keyed on the parts' own attributes: the Levels stacked and slid,
 * the Level that becomes active visible at once and only the leaving one hidden after the slide.
 */
const LAYOUT = `
[data-slot='drill-down-menu'] { display: block; width: 300px; }
[data-slot='drill-down-menu-viewport'] { display: block; position: relative; overflow: clip; height: var(${HEIGHT_VARIABLE}, auto); }
[data-slot='drill-down-menu-level'] { display: block; position: absolute; top: 0; left: 0; box-sizing: border-box; width: 100%; max-height: 200px; overflow-y: auto; transition: translate ${SLIDE}ms, visibility 0s ${SLIDE}ms; }
[data-slot='drill-down-menu-level'][data-active] { position: relative; visibility: visible; transition: translate ${SLIDE}ms, visibility 0s; }
[data-slot='drill-down-menu-level'][data-behind] { visibility: hidden; translate: -100% 0; }
[data-slot='drill-down-menu-level'][data-ahead] { visibility: hidden; translate: 100% 0; }
[data-slot='drill-down-menu-level-item'] { display: block; height: 44px; }
`

/** The fixtures' CSS in the document for the suite that calls it. */
export function useLayout() {
  let sheet: HTMLStyleElement
  beforeAll(() => {
    sheet = document.createElement('style')
    sheet.textContent = LAYOUT
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet.remove()
  })
}
