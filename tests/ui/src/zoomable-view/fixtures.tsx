import * as React from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import { ZoomableView } from '@base-ui/react/zoomable-view'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { firePointer, isJSDOM } from '#test-utils'

/**
 * Shared by the ZoomableView suite. Upstream has no zoomable view: the suite is the spec.
 *
 * The Viewport and the Content are 300 by 200, so at zoom 2 the Content pans 150 sideways and 100
 * up and down. Every part has a `data-testid` of its name, the Pan buttons suffixed with their
 * direction.
 */

export const WIDTH = 300
export const HEIGHT = 200

export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

export const picture = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><rect width="100%" height="100%" fill="${fill}"/></svg>`,
  )}`

export interface ViewProps {
  rootProps?: Record<string, any>
  viewportProps?: Record<string, any>
  /** The props of every button. */
  buttonProps?: Record<string, any>
  /** The Content is an `img` of this source. */
  image?: string
  /** What the Content holds when it is not an image. */
  children?: React.ReactNode
}

export function View(props: ViewProps) {
  const { image, buttonProps } = props
  const size = { width: `${WIDTH}px`, height: `${HEIGHT}px` }
  return (
    <ZoomableView.Root data-testid="root" {...props.rootProps}>
      <ZoomableView.Viewport
        data-testid="viewport"
        style={{ ...size, display: 'block', position: 'relative', overflow: 'hidden' }}
        {...props.viewportProps}
      >
        <ZoomableView.Content
          data-testid="content"
          style={{ ...size, display: 'block' }}
          {...(image ? { render: <img src={image} alt="A map" /> } : {})}
        >
          {image ? undefined : props.children}
        </ZoomableView.Content>
      </ZoomableView.Viewport>
      <ZoomableView.ZoomIn data-testid="zoom-in" {...buttonProps}>
        +
      </ZoomableView.ZoomIn>
      <ZoomableView.ZoomOut data-testid="zoom-out" {...buttonProps}>
        -
      </ZoomableView.ZoomOut>
      <ZoomableView.Reset data-testid="reset" {...buttonProps}>
        Fit
      </ZoomableView.Reset>
      {DIRECTIONS.map((direction) => (
        <ZoomableView.Pan
          key={direction}
          data-testid={`pan-${direction}`}
          direction={direction}
          {...buttonProps}
        >
          {direction}
        </ZoomableView.Pan>
      ))}
      <ZoomableView.Value data-testid="value" />
    </ZoomableView.Root>
  )
}

export const byId = (id: string) => screen.getByTestId(id)
export const root = () => byId('root')
export const viewport = () => byId('viewport')
export const content = () => byId('content')

const variable = (name: string) =>
  Number.parseFloat(content().style.getPropertyValue(`--zoomable-view-${name}`))

export const zoom = () => variable('zoom')
export const offset = () => ({ x: variable('pan-x'), y: variable('pan-y') })

/** jsdom's CSSOM drops `touch-action` from a style written as a string. */
export function touchAction() {
  const { style } = viewport()
  const written = /touch-action:\s*([^;]+)/.exec(viewport().getAttribute('style') ?? '')?.[1]
  return style.touchAction || written || ''
}

export const status = () => root().querySelector('[role="status"]')!.textContent

/** A click that reaches an `aria-disabled` button too, which a browser driver waits out. */
export async function press(id: string) {
  await act(async () => {
    fireEvent.click(byId(id))
  })
}

/** A key pressed on `target`, focused first; resolves to whether it was left unprevented. */
export async function key(target: HTMLElement, name: string, init: Record<string, unknown> = {}) {
  await act(async () => {
    if (target.ownerDocument.activeElement !== target) target.focus()
  })
  let left = true
  await act(async () => {
    left = (await fireEvent.keyDown(target, { key: name, ...init })) as boolean
  })
  return left
}

/** A turn of the wheel over the middle of the Viewport; resolves to whether it was left unprevented. */
export async function wheel(deltaY: number, init: Record<string, unknown> = {}) {
  const rect = viewport().getBoundingClientRect()
  let left = true
  await act(async () => {
    left = (await fireEvent.wheel(viewport(), {
      deltaY,
      clientX: rect.left + WIDTH / 2,
      clientY: rect.top + HEIGHT / 2,
      ...init,
    })) as boolean
  })
  return left
}

let time = 1000

/** A pointer event on the Viewport at a point of it. */
export async function pointer(
  type: 'down' | 'move' | 'up' | 'cancel',
  x: number,
  y: number,
  init: Record<string, unknown> = {},
) {
  const rect = viewport().getBoundingClientRect()
  time += 40
  const event = {
    pointerType: 'touch',
    pointerId: 1,
    isPrimary: true,
    button: 0,
    buttons: type === 'up' || type === 'cancel' ? 0 : 1,
    clientX: rect.left + x,
    clientY: rect.top + y,
    timeStamp: time,
    ...init,
  }
  await act(async () => {
    if (type === 'cancel') fireEvent.pointerCancel(viewport(), event)
    else firePointer[type](viewport(), event)
  })
}

export const SECOND = { pointerId: 2, isPrimary: false }

export async function drag(x: number, y: number, init: Record<string, unknown> = {}) {
  await pointer('down', 150, 100, init)
  await pointer('move', 150 + x / 2, 100 + y / 2, init)
  await pointer('move', 150 + x, 100 + y, init)
  await pointer('up', 150 + x, 100 + y, init)
}

export async function tap(x: number, y: number) {
  await pointer('down', x, y)
  await pointer('up', x, y)
}

const observers = new Set<() => void>()

/** A change of the Viewport's size, as a `ResizeObserver` of a browser reports it. */
export async function resizeViewport(width: number) {
  await act(async () => {
    viewport().style.width = `${width}px`
    for (const observer of observers) observer()
  })
}

/**
 * jsdom has no layout and no `ResizeObserver`: an element's size is its inline width and height and
 * it sits at the Viewport's top left corner. A browser keeps its own. Call it in a `describe`.
 */
export function useLayout() {
  const names = ['clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight'] as const
  const corner = ['offsetLeft', 'offsetTop', 'offsetParent'] as const
  const saved = new Map<string, PropertyDescriptor | undefined>()

  beforeEach(() => {
    if (!isJSDOM) return
    for (const name of [...names, ...corner]) {
      saved.set(name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name))
    }
    for (const name of names) {
      const side = name.endsWith('Width') ? 'width' : 'height'
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        get(this: HTMLElement) {
          return Number.parseFloat(this.style[side]) || 0
        },
      })
    }
    for (const name of corner) {
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        get: () => (name === 'offsetParent' ? null : 0),
      })
    }
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly run: () => void

        constructor(callback: () => void) {
          this.run = () => callback()
        }

        observe() {
          observers.add(this.run)
        }

        unobserve() {}

        disconnect() {
          observers.delete(this.run)
        }
      },
    )
  })

  afterEach(() => {
    if (!isJSDOM) return
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor)
      else delete (HTMLElement.prototype as any)[name]
    }
    saved.clear()
    observers.clear()
    vi.unstubAllGlobals()
  })
}
