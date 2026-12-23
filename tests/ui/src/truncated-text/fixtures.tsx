import * as React from 'react'
import { afterEach, beforeEach } from 'vitest'
import * as TruncatedTextModule from '@base-ui/react/truncated-text'
import { Tooltip } from '@base-ui/react/tooltip'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'
import { frames, settle } from '../neutral/timing'

/**
 * Shared by the TruncatedText suite. `Scene` renders a button "Before", a box of `width` px around
 * the Root (a Text and a Popup with no children), then a button "After". Test ids: `before`, `box`,
 * `text`, `positioner`, `popup`, `after`.
 *
 * jsdom has no layout, so `useLayout` gives it one: an element is as wide as the nearest
 * `data-box` says, a character is 10px, and `resize` reports to the observers as a browser would.
 * The browsers lay the same scene out themselves.
 */
const namespace = TruncatedTextModule as Record<string, any>

export const TruncatedText = namespace.TruncatedText
export const ported = TruncatedText != null

export const LONG = 'packages/app/src/components/navigation/Navigation.tsx'
export const SHORT = 'a.ts'
export const NARROW = 120
export const WIDE = 900
export const FONT = '16px/1.5 monospace'

export interface SceneProps {
  text?: string
  width?: number
  rootProps?: Record<string, any>
  textProps?: Record<string, any>
  popupProps?: Record<string, any>
  boxStyle?: Record<string, any>
  /** `false` passes the string as the child alone for `truncate="middle"`. */
  textProp?: boolean
  /** Wraps the Text, to put it inside a link, a cell or a card. */
  wrap?: (node: any) => any
  /** Replaces the Text's children. */
  children?: any
}

export function Parts(props: SceneProps) {
  const { text = LONG, rootProps, textProps, popupProps, textProp = true } = props
  const middle = rootProps?.truncate === 'middle'
  const node = (
    <TruncatedText.Text
      data-testid="text"
      delay={0}
      {...(middle && textProp ? { text } : {})}
      {...textProps}
    >
      {props.children ?? text}
    </TruncatedText.Text>
  )
  return (
    <TruncatedText.Root {...rootProps}>
      {props.wrap ? props.wrap(node) : node}
      <TruncatedText.Portal>
        <TruncatedText.Positioner data-testid="positioner">
          <TruncatedText.Popup data-testid="popup" {...popupProps} />
        </TruncatedText.Positioner>
      </TruncatedText.Portal>
    </TruncatedText.Root>
  )
}

export function Scene(props: SceneProps) {
  const { width = NARROW } = props
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <div data-testid="box" data-box={width} style={{ width, font: FONT, ...props.boxStyle }}>
        <Parts {...props} />
      </div>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export function Rows({ texts, ...props }: SceneProps & { texts: string[] }) {
  return (
    <Tooltip.Provider>
      {texts.map((text, index) => (
        <div
          key={index}
          data-box={props.width ?? NARROW}
          style={{ width: props.width ?? NARROW, font: FONT }}
        >
          <TruncatedText.Root {...props.rootProps}>
            <TruncatedText.Text
              data-testid={`row-${index}`}
              {...(props.rootProps?.truncate === 'middle' ? { text } : {})}
            >
              {text}
            </TruncatedText.Text>
          </TruncatedText.Root>
        </div>
      ))}
    </Tooltip.Provider>
  )
}

/** One link around a cut Text for each string, under a Provider. */
export function Shared({
  texts,
  onOpenChange,
}: {
  texts: string[]
  onOpenChange?: (index: number, open: boolean) => void
}) {
  return (
    <Tooltip.Provider>
      <button type="button" data-testid="before">
        Before
      </button>
      <a data-testid="owner" href="#file">
        {texts.map((text, index) => (
          <span
            key={index}
            data-testid={`box-${index}`}
            data-box={NARROW}
            style={{ display: 'block', width: NARROW, font: FONT }}
          >
            <TruncatedText.Root onOpenChange={(open: boolean) => onOpenChange?.(index, open)}>
              <TruncatedText.Text data-testid={`text-${index}`} delay={0}>
                {text}
              </TruncatedText.Text>
              <TruncatedText.Portal>
                <TruncatedText.Positioner>
                  <TruncatedText.Popup data-testid={`popup-${index}`} />
                </TruncatedText.Positioner>
              </TruncatedText.Portal>
            </TruncatedText.Root>
          </span>
        ))}
      </a>
    </Tooltip.Provider>
  )
}

export const textElement = () => screen.getByTestId('text')
export const popup = () => screen.queryByTestId('popup')
export const cut = (element: Element = textElement()) => element.hasAttribute('data-truncated')

export class ResizeStub {
  static made: ResizeStub[] = []
  observed = new Set<Element>()
  constructor(private callback: (entries: any[], observer: any) => void) {
    ResizeStub.made.push(this)
  }
  observe(element: Element) {
    this.observed.add(element)
  }
  unobserve(element: Element) {
    this.observed.delete(element)
  }
  disconnect() {
    this.observed.clear()
  }
  report() {
    const entries = Array.from(this.observed, (target) => ({
      target,
      contentRect: target.getBoundingClientRect(),
      borderBoxSize: [],
      contentBoxSize: [],
    }))
    if (entries.length) this.callback(entries, this)
  }
}

export function useLayout() {
  const restores: (() => void)[] = []
  const stub = (target: object, name: string, descriptor: PropertyDescriptor) => {
    const before = Object.getOwnPropertyDescriptor(target, name)
    Object.defineProperty(target, name, { configurable: true, ...descriptor })
    restores.push(() => {
      if (before) Object.defineProperty(target, name, before)
      else delete (target as Record<string, unknown>)[name]
    })
  }
  const box = (element: Element) =>
    Number(element.closest('[data-box]')?.getAttribute('data-box') ?? 0)
  const rect = (width: number) =>
    ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      width,
      right: width,
      height: width ? 20 : 0,
      bottom: width ? 20 : 0,
    }) as DOMRect

  beforeEach(() => {
    if (!isJSDOM) return
    ResizeStub.made = []
    for (const view of new Set([window, document.defaultView!])) {
      stub(view, 'ResizeObserver', { writable: true, value: ResizeStub })
    }
    const width = {
      get(this: Element) {
        return box(this)
      },
    }
    stub(HTMLElement.prototype, 'clientWidth', width)
    stub(HTMLElement.prototype, 'offsetWidth', width)
    stub(HTMLElement.prototype, 'offsetHeight', {
      get(this: Element) {
        return box(this) ? 20 : 0
      },
    })
    stub(HTMLElement.prototype, 'scrollWidth', {
      get(this: Element) {
        return Math.max(box(this), (this.textContent ?? '').length * 10)
      },
    })
    stub(HTMLElement.prototype, 'getBoundingClientRect', {
      writable: true,
      value(this: Element) {
        return rect(box(this))
      },
    })
    stub(Range.prototype, 'getBoundingClientRect', {
      writable: true,
      value(this: Range) {
        return rect(this.toString().length * 10)
      },
    })
  })
  afterEach(() => {
    for (const restore of restores.splice(0).reverse()) restore()
  })
}

/** Waits until every Text has been measured. */
export async function measured() {
  await settle()
  if (isJSDOM) {
    await act(async () => {
      for (const observer of ResizeStub.made) observer.report()
    })
  }
  await frames(3)
  await settle()
}

export async function resize(width: number, element: HTMLElement = screen.getByTestId('box')) {
  await act(async () => {
    element.setAttribute('data-box', String(width))
    element.style.width = `${width}px`
  })
  await measured()
}

export async function hover(element: HTMLElement = textElement()) {
  await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
  await fireEvent.mouseEnter(element)
  await fireEvent.mouseMove(element)
  await settle()
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
  await settle()
}

export async function blur(element: HTMLElement) {
  await act(async () => {
    element.blur()
  })
  await settle()
}

/** The copy event a browser fires at the selection, with a clipboard the test can read. */
export async function copy(target: Node) {
  const data = new Map<string, string>()
  const event = new Event('copy', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
    },
  })
  await act(async () => {
    target.dispatchEvent(event)
  })
  return { text: data.get('text/plain'), prevented: event.defaultPrevented }
}

export function naturalWidth(text: string) {
  const span = document.createElement('span')
  span.style.cssText = `font:${FONT};white-space:nowrap`
  span.textContent = text
  document.body.append(span)
  const { width } = span.getBoundingClientRect()
  span.remove()
  return width
}
