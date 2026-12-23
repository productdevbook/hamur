import * as React from 'react'
import { afterEach, beforeEach } from 'vitest'
import { WheelPicker } from '@base-ui/react/wheel-picker'
import { act, screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'
import { settle } from '../neutral/timing'

/** The height of a row: the default `2.5rem`, which jsdom is told and a browser computes. */
export const ROW = 40

export const HOURS = ['07', '08', '09', '10', '11', '12']
export const MINUTES = ['00', '15', '30', '45']
export const days = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

export type ColumnProps = Record<string, any> & { items?: readonly unknown[] }

export function Column(props: ColumnProps) {
  return (
    <WheelPicker.Column {...(props as any)}>
      {(item: any) => (
        <WheelPicker.Item key={item} value={item}>
          {item}
        </WheelPicker.Item>
      )}
    </WheelPicker.Column>
  )
}

export interface PickerProps {
  rootProps?: Record<string, any>
  hour?: ColumnProps
  minute?: ColumnProps | null
}

/** A named Root with an Indicator and two labelled columns, the hour at 09 and the minute at 30. */
export function Picker(props: PickerProps) {
  const { rootProps, hour, minute = {} } = props
  return (
    <WheelPicker.Root aria-label="Time" data-testid="root" {...rootProps}>
      <WheelPicker.Indicator data-testid="indicator" />
      <WheelPicker.ColumnLabel data-testid="hour-label">Hour</WheelPicker.ColumnLabel>
      <Column data-testid="hour" items={HOURS} defaultValue="09" {...hour} />
      {minute ? (
        <React.Fragment>
          <WheelPicker.ColumnLabel data-testid="minute-label">Minute</WheelPicker.ColumnLabel>
          <Column data-testid="minute" items={MINUTES} defaultValue="30" {...minute} />
        </React.Fragment>
      ) : null}
    </WheelPicker.Root>
  )
}

export const byTestId = (id: string) => screen.getByTestId(id)
export const hours = () => byTestId('hour')
export const minutes = () => byTestId('minute')
export const options = (column: Element) =>
  Array.from(column.querySelectorAll<HTMLElement>('[role="option"]'))
export const option = (column: Element, text: string) =>
  options(column).find((each) => each.textContent === text)!
export const selected = (column: Element) =>
  column.querySelector('[aria-selected="true"]')?.textContent

export interface Scroll {
  top: number
  behavior: string | undefined
}

/**
 * jsdom has no layout: a column is five rows high, its rows follow two rows of padding, an instant
 * `scrollTo` moves and a smooth one is only recorded. A browser lays the parts out itself, given the
 * `display` that a custom element has only from the app.
 */
export function useLayout() {
  const scrolls: Scroll[] = []
  if (!isJSDOM) {
    const sheet = document.createElement('style')
    sheet.textContent = '[role="listbox"], [role="option"] { display: block }'
    beforeEach(() => document.head.append(sheet))
    afterEach(() => sheet.remove())
    return scrolls
  }
  const isColumn = (element: Element) => element.getAttribute('role') === 'listbox'
  const isRow = (element: Element) => element.getAttribute('role') === 'option'
  const stubs: Record<string, PropertyDescriptor> = {
    clientHeight: {
      get(this: Element) {
        return isColumn(this) ? ROW * 5 : 0
      },
    },
    offsetHeight: {
      get(this: Element) {
        return isRow(this) ? ROW : 0
      },
    },
    offsetTop: {
      get(this: Element) {
        return isRow(this) ? ROW * 2 + options(this.parentElement!).indexOf(this as never) * ROW : 0
      },
    },
    onscrollend: { value: null, writable: true },
    scrollTo: {
      writable: true,
      value(this: Element, to: ScrollToOptions) {
        scrolls.push({ top: to.top!, behavior: to.behavior })
        if (to.behavior === 'instant') {
          this.scrollTop = to.top!
        }
      },
    },
  }
  const before = new Map<string, PropertyDescriptor | undefined>()
  beforeEach(() => {
    scrolls.length = 0
    for (const [name, stub] of Object.entries(stubs)) {
      before.set(name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name))
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...stub })
    }
  })
  afterEach(() => {
    for (const [name, descriptor] of before) {
      if (descriptor) {
        Object.defineProperty(HTMLElement.prototype, name, descriptor)
      } else {
        delete (HTMLElement.prototype as any)[name]
      }
    }
  })
  return scrolls
}

/** Lets the microtasks and the frame that follow a change run. */
export async function flush() {
  await settle()
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 40)
    })
  })
}

/** jsdom only: a scroll of the reader that has not come to rest. */
export async function scrollOn(column: Element, row: number) {
  await act(async () => {
    column.scrollTop = row * ROW
    column.dispatchEvent(new Event('scroll'))
  })
}

export async function scrollEnd(column: Element) {
  await act(async () => {
    column.dispatchEvent(new Event('scrollend'))
  })
  await flush()
}

/** A scroll of the reader, to rest at a row. */
export async function scrollToRow(column: Element, row: number) {
  if (isJSDOM) {
    await scrollOn(column, row)
    await scrollEnd(column)
    return
  }
  await act(async () => {
    const ended = new Promise((resolve) => {
      column.addEventListener('scrollend', resolve, { once: true })
    })
    column.scrollTop = row * ROW
    await ended
  })
  await flush()
}

export async function dispatch(target: EventTarget, event: Event) {
  await act(async () => {
    target.dispatchEvent(event)
  })
  return event
}

export const keydown = (key: string, init: KeyboardEventInit = {}) =>
  dispatch(
    document.activeElement!,
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )

export const pointer = (target: Element, type: string, init: PointerEventInit = {}) =>
  dispatch(
    target,
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerType: 'mouse',
      pointerId: 1,
      button: 0,
      buttons: type === 'pointermove' ? 1 : 0,
      ...init,
    }),
  )

export const click = (target: Element) =>
  dispatch(target, new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))

export async function focusSelected(column: Element) {
  await act(async () => {
    column.querySelector<HTMLElement>('[aria-selected="true"]')!.focus()
  })
}

/** The row at the middle of a column and how far its middle is from the column's. Browser only. */
export function centred(column: Element) {
  const box = column.getBoundingClientRect()
  const middle = box.top + box.height / 2
  return options(column)
    .map((row) => {
      const rect = row.getBoundingClientRect()
      return { text: row.textContent, away: Math.abs(rect.top + rect.height / 2 - middle) }
    })
    .reduce((a, b) => (b.away < a.away ? b : a))
}
