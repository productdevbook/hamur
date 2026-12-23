import * as React from 'react'
import { AvailabilityGrid } from '@base-ui/react/availability-grid'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { firePointer, isJSDOM } from '#test-utils'

/**
 * Shared by the AvailabilityGrid suite. Upstream has no availability grid: the suite is the spec.
 *
 * `Schedule` renders Monday to Wednesday, 9:00 to 12:00 in half hours, with a Legend of five items
 * and an ActiveCell, between two buttons. The Grid's content is queried by role and data attributes
 * only: the web Grid renders the same rows itself.
 */

export const DAYS = [1, 2, 3]
export const TIMES = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']
export const CELL_WIDTH = 80
export const CELL_HEIGHT = 24

export interface Range {
  day: number | string
  start: string
  end: string
}

export const range = (day: number | string, start: string, end: string): Range => ({
  day,
  start,
  end,
})

export const RESPONSES = [
  { id: 'ada', label: 'Ada', value: [range(1, '09:00', '10:00')] },
  { id: 'ben', label: 'Ben', value: [range(1, '09:00', '09:30')] },
]

export interface ScheduleProps {
  rootProps?: Record<string, any>
  caption?: boolean
}

export function Schedule(props: ScheduleProps) {
  const { rootProps = {}, caption = false } = props
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <AvailabilityGrid.Root
        data-testid="root"
        days={DAYS}
        minTime="09:00"
        maxTime="12:00"
        {...rootProps}
      >
        <AvailabilityGrid.Grid data-testid="grid">
          {(layout: any) => (
            <React.Fragment>
              {caption ? <AvailabilityGrid.Caption>Working hours</AvailabilityGrid.Caption> : null}
              <AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridRow>
                  <td />
                  {layout.days.map((day: any) => (
                    <AvailabilityGrid.DayHeader key={day.day} day={day.day} />
                  ))}
                </AvailabilityGrid.GridRow>
              </AvailabilityGrid.GridHeader>
              <AvailabilityGrid.GridBody>
                {layout.rows.map((row: any) => (
                  <AvailabilityGrid.GridRow key={row.time}>
                    <AvailabilityGrid.TimeHeader time={row.time} />
                    {layout.days.map((day: any) => (
                      <AvailabilityGrid.Cell
                        key={day.day}
                        day={day.day}
                        time={row.time}
                        style={{ width: CELL_WIDTH, height: CELL_HEIGHT, padding: 0 }}
                      />
                    ))}
                  </AvailabilityGrid.GridRow>
                ))}
              </AvailabilityGrid.GridBody>
            </React.Fragment>
          )}
        </AvailabilityGrid.Grid>
        <AvailabilityGrid.ActiveCell data-testid="active" />
        <AvailabilityGrid.Legend data-testid="legend">
          {[0, 1, 2, 3, 4].map((level) => (
            <AvailabilityGrid.LegendItem key={level} level={level} data-testid={`level-${level}`} />
          ))}
        </AvailabilityGrid.Legend>
      </AvailabilityGrid.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id)
export const root = () => byId('root')
export const grid = () => screen.getByRole('grid')
export const before = () => byId('before')
export const after = () => byId('after')

function find(selector: string) {
  const found = grid().querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Nothing matches ${selector}`)
  return found
}

export const cell = (day: number | string, time: string) =>
  find(`[role="gridcell"][data-day="${day}"][data-time="${time}"]`)
export const dayHeader = (day: number | string) => find(`th[data-day="${day}"]`)
export const timeHeader = (time: string) => find(`th[data-time="${time}"]`)
export const dayButton = (day: number | string) => find(`th[data-day="${day}"] button`)
export const timeButton = (time: string) => find(`th[data-time="${time}"] button`)

export const cells = () => [...grid().querySelectorAll<HTMLElement>('[role="gridcell"]')]
export const slotId = (element: Element) =>
  `${element.getAttribute('data-day')} ${element.getAttribute('data-time')}`
export const marked = (attribute: string) =>
  cells()
    .filter((element) => element.hasAttribute(attribute))
    .map(slotId)
export const tabStops = () => [...grid().querySelectorAll<HTMLElement>('[tabindex="0"]')]

export const status = () => root().querySelector('[role="status"]')!
export const hiddenInput = () => root().querySelector<HTMLInputElement>(':scope > input')!

/** Locale data writes narrow and thin spaces before the day period. */
export const plain = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

/** jsdom has no layout, so the cells get the boxes a browser would give them, row by row. */
export function layout() {
  if (!isJSDOM) return
  for (const element of cells()) {
    const column = DAYS.indexOf(Number(element.getAttribute('data-day')))
    const row = TIMES.indexOf(element.getAttribute('data-time')!)
    element.getBoundingClientRect = () =>
      new DOMRect(column * CELL_WIDTH, row * CELL_HEIGHT, CELL_WIDTH, CELL_HEIGHT)
  }
}

export function centre(element: Element) {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

let clock = 0

/** A pointer pressed on a slot. `up` on the slot it started on is followed by its click. */
export async function press(
  target: HTMLElement,
  init: { pointerType?: 'mouse' | 'touch' | 'pen'; shiftKey?: boolean; button?: number } = {},
) {
  const pointer = { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, ...init }
  let last = centre(target)
  let over: HTMLElement = target
  clock += 1000
  await act(async () => {
    firePointer.down(target, { ...pointer, buttons: 1, ...last, timeStamp: clock })
  })
  const moveTo = async (next: HTMLElement | { clientX: number; clientY: number }) => {
    clock += 16
    const element = next instanceof Element ? (next as HTMLElement) : null
    over = element ?? document.body
    last = element ? centre(element) : (next as { clientX: number; clientY: number })
    await act(async () => {
      firePointer.move(over, { ...pointer, buttons: 1, ...last, timeStamp: clock })
    })
  }
  return {
    moveTo,
    async up() {
      clock += 16
      await act(async () => {
        firePointer.up(over, { ...pointer, buttons: 0, ...last, timeStamp: clock })
        if (over === target) fireEvent.click(target, { detail: 1, shiftKey: init.shiftKey })
      })
    },
    async cancel() {
      await act(async () => {
        fireEvent.pointerCancel(over, { ...pointer, ...last })
      })
    },
  }
}

export async function drag(from: HTMLElement, to: HTMLElement) {
  const pointer = await press(from)
  await pointer.moveTo(to)
  await pointer.up()
}

export async function click(target: Element, init: Record<string, unknown> = {}) {
  await act(async () => {
    fireEvent.click(target, init)
  })
}

export async function focus(target: HTMLElement) {
  await act(async () => {
    target.focus()
  })
}

/** A key pressed on the focused element; resolves to whether it was left unprevented. */
export async function key(name: string, init: Record<string, unknown> = {}) {
  let unprevented = true
  await act(async () => {
    unprevented = fireEvent.keyDown(document.activeElement!, { key: name, ...init })
  })
  return unprevented
}
