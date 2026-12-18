import * as React from 'react'
import { afterEach, vi } from 'vitest'
import { BottomNavigation } from '@base-ui/react/bottom-navigation'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'

/**
 * Shared by the BottomNavigation suite. Upstream has no bottom bar: the suite is the spec.
 *
 * Elements are found by `data-testid`: `root`, `list`, then `item-`, `link-`, `icon-`, `label-` and
 * `badge-` followed by `home`, `inbox` or `profile`.
 */

export const HEIGHT = 64
export const HEIGHT_VARIABLE = '--bottom-navigation-height'

export type Destination = 'home' | 'inbox' | 'profile'

export const DESTINATIONS: Destination[] = ['home', 'inbox', 'profile']

const NAMES: Record<Destination, string> = { home: 'Home', inbox: 'Inbox', profile: 'Profile' }

export interface BarProps {
  rootProps?: Record<string, any>
  /** The Link that is the current destination; none by default. */
  active?: Destination | Destination[] | null
  /** Whether the Inbox has a Badge (3). */
  badge?: boolean
  /** Whether the Labels are rendered. */
  labels?: boolean
  linkProps?: Record<string, any>
  /** Items appended to the List, after Profile. */
  children?: React.ReactNode
}

/** A named Root of three Items, each a Link with an Icon and a Label, 64 pixels high. */
export function Bar(props: BarProps) {
  const { active = null, badge = true, labels = true } = props
  const activeList = Array.isArray(active) ? active : active ? [active] : []
  return (
    <BottomNavigation.Root
      data-testid="root"
      aria-label="Main"
      style={{ display: 'block', height: `${HEIGHT}px` }}
      {...props.rootProps}
    >
      <BottomNavigation.List data-testid="list">
        {DESTINATIONS.map((name) => (
          <BottomNavigation.Item key={name} data-testid={`item-${name}`}>
            <BottomNavigation.Link
              data-testid={`link-${name}`}
              href={`#${name}`}
              active={activeList.includes(name)}
              {...props.linkProps}
            >
              <BottomNavigation.Icon data-testid={`icon-${name}`}>*</BottomNavigation.Icon>
              {labels ? (
                <BottomNavigation.Label data-testid={`label-${name}`}>
                  {NAMES[name]}
                </BottomNavigation.Label>
              ) : null}
              {badge && name === 'inbox' ? (
                <BottomNavigation.Badge data-testid="badge-inbox">3</BottomNavigation.Badge>
              ) : null}
            </BottomNavigation.Link>
          </BottomNavigation.Item>
        ))}
        {props.children}
      </BottomNavigation.List>
    </BottomNavigation.Root>
  )
}

/** An Item with a button and no Link, as a More or a search trigger. */
export function Trigger() {
  return (
    <BottomNavigation.Item data-testid="item-more">
      <button type="button" data-testid="more">
        More
      </button>
    </BottomNavigation.Item>
  )
}

/** An Item with a Link named by its Label, to pass five. */
export function Extra() {
  return (
    <BottomNavigation.Item>
      <BottomNavigation.Link href="#extra">
        <BottomNavigation.Label>Extra</BottomNavigation.Label>
      </BottomNavigation.Link>
    </BottomNavigation.Item>
  )
}

/** A text field outside the bar and a checkbox, to put focus in an editable element or not. */
export function Fields() {
  return (
    <div>
      <input type="text" data-testid="text" aria-label="Text" />
      <textarea data-testid="area" aria-label="Area" />
      <input type="checkbox" data-testid="check" aria-label="Check" />
    </div>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const list = () => byTestId('list')
export const item = (name: Destination | 'more') => byTestId(`item-${name}`)
export const link = (name: Destination) => byTestId(`link-${name}`)
export const icon = (name: Destination) => byTestId(`icon-${name}`)
export const label = (name: Destination) => byTestId(`label-${name}`)
export const badge = () => byTestId('badge-inbox')

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

export async function blur(element: HTMLElement) {
  await act(() => element.blur())
}

/** A `keydown` on the focused element; resolves to whether it was left unprevented. */
export async function press(element: Element, key: string, init: Record<string, unknown> = {}) {
  return (await fireEvent.keyDown(element, { key, ...init })) as boolean
}

/** The names of the `aria-*` attributes and `role` an element has. */
export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))
}

export const heightVariable = () => document.documentElement.style.getPropertyValue(HEIGHT_VARIABLE)

const observers = new Set<() => void>()

/**
 * jsdom has no layout and no `ResizeObserver`: the Root's `offsetHeight` is its inline height and
 * `resized()` runs the callbacks of the observers. In Chromium both are the browser's. Call it in
 * a `beforeEach` or at the start of a test, before rendering.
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

/** Sets the Root's height and waits for the observer to report it. */
export async function resizeRoot(height: number) {
  root().style.height = `${height}px`
  if (isJSDOM) {
    await act(() => {
      for (const callback of observers) {
        callback()
      }
    })
    return
  }
  await act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
}

const restores: Array<() => void> = []

afterEach(() => {
  while (restores.length) {
    restores.pop()!()
  }
  document.documentElement.style.removeProperty(HEIGHT_VARIABLE)
})

export const SCROLL = { clientHeight: 500, scrollHeight: 2000, maxScroll: 1500 }

/**
 * A scroll container: a div outside the rendered tree whose `scrollTop`, `clientHeight` and
 * `scrollHeight` are the test's (500 high, 2000 of content), so the position does not depend on
 * layout. `scrollTo` sets the position and fires `scroll`.
 */
export function createScroller(scrollTop = 0, target?: Element) {
  const element = target ?? document.createElement('div')
  let top = scrollTop
  Object.defineProperties(element, {
    scrollTop: {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value
      },
    },
    clientHeight: { configurable: true, get: () => SCROLL.clientHeight },
    scrollHeight: { configurable: true, get: () => SCROLL.scrollHeight },
  })
  if (!target) {
    document.body.appendChild(element)
  }
  restores.push(() => {
    if (target) {
      delete (element as any).scrollTop
      delete (element as any).clientHeight
      delete (element as any).scrollHeight
    } else {
      element.remove()
    }
  })
  return {
    element,
    async scrollTo(next: number, eventTarget: EventTarget = element) {
      top = next
      await act(() => {
        eventTarget.dispatchEvent(new Event('scroll'))
      })
    },
  }
}

export interface FakeViewport {
  width: number
  height: number
  scale: number
}

/**
 * The visual viewport, the layout viewport's size and the VirtualKeyboard API as the test sets
 * them; they stay as they are until the test ends. `change()` tells the listeners.
 */
export function mockViewport(
  initial: { innerWidth?: number; innerHeight?: number; visualHeight?: number | null } = {},
) {
  const { innerWidth = 400, innerHeight = 800, visualHeight = innerHeight } = initial
  const keyboard = Object.assign(new EventTarget(), { boundingRect: { height: 0 } })
  const visual =
    visualHeight === null
      ? null
      : Object.assign(new EventTarget(), { height: visualHeight, scale: 1, width: innerWidth })

  const define = (target: object, key: string, value: unknown) => {
    const original = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, { configurable: true, writable: true, value })
    restores.push(() => {
      if (original) {
        Object.defineProperty(target, key, original)
      } else {
        delete (target as any)[key]
      }
    })
  }
  define(window, 'innerWidth', innerWidth)
  define(window, 'innerHeight', innerHeight)
  define(window, 'visualViewport', visual)
  define(window.navigator, 'virtualKeyboard', undefined)

  return {
    visual,
    keyboard,
    /** Gives the page a VirtualKeyboard API; call before rendering. */
    withVirtualKeyboard() {
      define(window.navigator, 'virtualKeyboard', keyboard)
    },
    async resize(next: {
      innerWidth?: number
      innerHeight?: number
      visualHeight?: number
      scale?: number
    }) {
      if (next.innerWidth !== undefined) (window as any).innerWidth = next.innerWidth
      if (next.innerHeight !== undefined) (window as any).innerHeight = next.innerHeight
      if (visual) {
        if (next.visualHeight !== undefined) visual.height = next.visualHeight
        if (next.scale !== undefined) visual.scale = next.scale
      }
      await act(() => {
        if (next.innerWidth !== undefined || next.innerHeight !== undefined) {
          window.dispatchEvent(new Event('resize'))
        }
        visual?.dispatchEvent(new Event('resize'))
      })
    },
    async geometryChange(height: number) {
      keyboard.boundingRect = { height }
      await act(() => {
        keyboard.dispatchEvent(new Event('geometrychange'))
      })
    },
  }
}
