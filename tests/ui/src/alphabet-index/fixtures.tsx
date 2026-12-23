import * as React from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import * as AlphabetIndexModule from '@base-ui/react/alphabet-index'
import { Virtualizer } from '@base-ui/react/virtualizer'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'
import { frames } from '../neutral/timing'

export const AlphabetIndex = (AlphabetIndexModule as any).AlphabetIndex
export const ported = AlphabetIndex != null

export const CENTER = '--alphabet-index-item-center'
export const PORT = 300
export const SECTION = 400
export const ROW = 20

/** Where each Section starts in the scroller's content. */
export const TOPS: Record<string, number> = { A: 0, C: 400, D: 800, F: 1200 }
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

export interface ContactsProps {
  rootProps?: Record<string, any>
  listProps?: Record<string, any>
  bubbleProps?: Record<string, any>
  sectionProps?: Record<string, any>
  itemProps?: Record<string, any>
  letters?: string[]
  sections?: string[]
  /** By default the letters with no Section. */
  disabled?: string[]
  children?: React.ReactNode
}

/**
 * A scroller of 300px with Sections of 400px for A, C, D and F, each a heading and a button, and a
 * fixed List of seven letters 20px high. B, E and G have no Section.
 */
export function Contacts(props: ContactsProps) {
  const { letters = LETTERS, sections = Object.keys(TOPS) } = props
  const disabled = props.disabled ?? letters.filter((letter) => !sections.includes(letter))
  return (
    <div data-testid="scroller" style={{ height: `${PORT}px`, overflow: 'auto' }}>
      <AlphabetIndex.Root data-testid="root" {...props.rootProps}>
        {sections.map((value) => (
          <AlphabetIndex.Section
            key={value}
            value={value}
            data-testid={`section-${value}`}
            style={{ display: 'block', height: `${SECTION}px`, overflow: 'clip' }}
            {...props.sectionProps}
          >
            <h2 style={{ margin: 0 }}>{value}</h2>
            <button type="button" data-testid={`contact-${value}`}>
              {value} contact
            </button>
          </AlphabetIndex.Section>
        ))}
        <AlphabetIndex.List
          data-testid="list"
          style={{ position: 'fixed', top: '10px', right: 0, width: '24px', touchAction: 'none' }}
          {...props.listProps}
        >
          {letters.map((value) => (
            <AlphabetIndex.Item
              key={value}
              value={value}
              disabled={disabled.includes(value)}
              data-testid={`item-${value}`}
              style={{ display: 'block', height: `${ROW}px`, padding: 0, border: 0 }}
              {...props.itemProps}
            >
              {value}
            </AlphabetIndex.Item>
          ))}
        </AlphabetIndex.List>
        <AlphabetIndex.Bubble data-testid="bubble" {...props.bubbleProps} />
        {props.children}
      </AlphabetIndex.Root>
    </div>
  )
}

export const GROUP_SIZE = 20

export interface Group {
  letter: string
  items: string[]
}

const group = (letter: string): Group => ({
  letter,
  items: Array.from({ length: GROUP_SIZE }, (_, at) => `${letter} name ${at + 1}`),
})

export const GROUPS = Array.from('ABCDEFGHIJKL', group)
export const OTHER_GROUPS = Array.from('MNOPQRSTUVWX', group)

/** A grouped Virtualizer that scrolls itself, in place of the Sections. */
export function Virtual(props: { rootProps?: Record<string, any>; groups?: Group[] }) {
  const { groups = GROUPS } = props
  return (
    <AlphabetIndex.Root data-testid="root" {...props.rootProps}>
      <Virtualizer
        data-testid="virtualizer"
        items={groups}
        getGroupKey={(group: Group) => group.letter}
        itemHeight={30}
        estimatedGroupHeaderHeight={40}
        style={{ height: `${PORT}px`, width: '200px' }}
        renderGroupHeader={(group: Group, _: number, headerProps: Record<string, any>) => (
          <div {...headerProps} data-testid={`header-${group.letter}`} style={{ height: '40px' }}>
            {group.letter}
          </div>
        )}
      >
        {(item: string, _: number, rowProps: Record<string, any>) => (
          <div {...rowProps} style={{ ...rowProps.style, height: '30px' }}>
            {item}
          </div>
        )}
      </Virtualizer>
      <AlphabetIndex.List
        data-testid="list"
        style={{ position: 'fixed', top: '10px', right: 0, width: '24px', touchAction: 'none' }}
      >
        {groups.map(({ letter }) => (
          <AlphabetIndex.Item
            key={letter}
            value={letter}
            data-testid={`item-${letter}`}
            style={{ display: 'block', height: `${ROW}px`, padding: 0, border: 0 }}
          >
            {letter}
          </AlphabetIndex.Item>
        ))}
      </AlphabetIndex.List>
    </AlphabetIndex.Root>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const list = () => byTestId('list')
export const scroller = () => byTestId('scroller')
export const item = (value: string) => byTestId(`item-${value}`)
export const section = (value: string) => byTestId(`section-${value}`)
export const contact = (value: string) => byTestId(`contact-${value}`)
export const bubble = () => screen.queryByTestId('bubble')

export const activeLetters = (letters = LETTERS) =>
  letters.filter((value) => item(value).getAttribute('aria-current') === 'true')
export const tabStops = (letters = LETTERS) =>
  letters.filter((value) => item(value).getAttribute('tabindex') === '0')

export const settle = () => frames(6)

/**
 * jsdom has no layout: the scroller, its Sections and the letters are given the boxes the fixture's
 * CSS gives them in a browser.
 */
export function useLayout() {
  if (!isJSDOM) {
    return
  }
  const positions = new WeakMap<Element, number>()
  const restores: (() => void)[] = []
  const isScroller = (element: Element) => element.getAttribute('data-testid') === 'scroller'

  beforeEach(() => {
    const define = (name: string, descriptor: PropertyDescriptor) => {
      const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...descriptor })
      restores.push(() => {
        if (own) Object.defineProperty(HTMLElement.prototype, name, own)
        else delete (HTMLElement.prototype as any)[name]
      })
    }
    define('clientHeight', {
      get(this: HTMLElement) {
        return isScroller(this) ? PORT : 0
      },
    })
    define('scrollHeight', {
      get(this: HTMLElement) {
        return isScroller(this) ? this.querySelectorAll('h2').length * SECTION : 0
      },
    })
    define('scrollTop', {
      get(this: HTMLElement) {
        return positions.get(this) ?? 0
      },
      set(this: HTMLElement, top: number) {
        positions.set(this, top)
      },
    })
    const rect = (top: number, height: number) =>
      ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top }) as DOMRect
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const id = this.getAttribute('data-testid') ?? ''
        const port = this.closest('[data-testid="scroller"]')
        if (id === 'scroller') return rect(100, PORT)
        if (id.startsWith('section-') && port) {
          const sections = Array.from(port.querySelectorAll('[data-testid^="section-"]'))
          const tops = sections.map((each) => TOPS[each.getAttribute('data-testid')!.slice(8)] ?? 0)
          const top = tops[sections.indexOf(this)]
          return rect(100 + top - (positions.get(port) ?? 0), SECTION)
        }
        if (id === 'list') return rect(10, this.children.length * ROW)
        if (id.startsWith('item-')) {
          const items = Array.from(byTestId('list').querySelectorAll('[data-testid^="item-"]'))
          return rect(10 + items.indexOf(this) * ROW, ROW)
        }
        return rect(0, 0)
      })
    restores.push(() => spy.mockRestore())
  })
  afterEach(() => {
    for (const restore of restores.splice(0).toReversed()) restore()
  })
}

export async function scrollTo(top: number, element: HTMLElement = scroller()) {
  await act(async () => {
    element.scrollTop = top
    if (isJSDOM) element.dispatchEvent(new Event('scroll'))
  })
  await settle()
}

export const middle = (value: string) => {
  const box = item(value).getBoundingClientRect()
  return box.top + box.height / 2
}

/** Dispatches a pointer event, of a mouse with a size and a pressure: not one of a screen reader. */
export async function pointer(
  type: string,
  target: EventTarget,
  clientY: number,
  init: PointerEventInit = {},
) {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    width: 10,
    height: 10,
    pressure: type === 'pointerup' ? 0 : 0.5,
    buttons: type === 'pointerup' ? 0 : 1,
    clientY,
    ...init,
  })
  await act(async () => {
    target.dispatchEvent(event)
  })
  return event
}

export const down = (value: string, init?: PointerEventInit) =>
  pointer('pointerdown', item(value), middle(value), init)
export const move = (clientY: number, init?: PointerEventInit) =>
  pointer('pointermove', document, clientY, init)
export const up = (clientY: number, init?: PointerEventInit) =>
  pointer('pointerup', document, clientY, init)

export async function mouseDown(value: string) {
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  await act(async () => {
    item(value).dispatchEvent(event)
  })
  return event
}

/** A press and release on a letter, with the click the browser sends after them. */
export async function tap(value: string) {
  await down(value)
  await up(middle(value))
  await act(async () => {
    fireEvent.click(item(value), { detail: 1 })
  })
}

export async function escape(init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Escape',
    ...init,
  })
  await act(async () => {
    document.body.dispatchEvent(event)
  })
  return event
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}
