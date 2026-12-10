import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { realWait, settle, useWarningClock } from './timing'

export const TODAY = '2026-11-07'
export const TYPEAHEAD_RESET = 600

export type Unit = 'month' | 'year'

const utc = (year: number, month = 1, day = 1) => {
  const value = new Date(0)
  value.setUTCFullYear(year, month - 1, day)
  return value
}

const gregorian = (locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' })

const monthParts = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return [year, number] as const
}

export const monthName = (locale: string, month: string) =>
  gregorian(locale, { month: 'long', year: 'numeric' }).format(utc(...monthParts(month)))

export const monthShort = (locale: string, month: string) =>
  gregorian(locale, { month: 'short' }).format(utc(...monthParts(month)))

export const monthLong = (locale: string, month: string) =>
  gregorian(locale, { month: 'long' }).format(utc(...monthParts(month)))

export const yearName = (locale: string, year: string) =>
  gregorian(locale, { year: 'numeric' }).format(utc(Number(year)))

export const yearText = (locale: string, year: string) =>
  new Intl.NumberFormat(locale, { useGrouping: false }).format(Number(year))

export const fullDate = (locale: string, date: string) => {
  const [year, month, day] = date.split('-').map(Number)
  return gregorian(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(utc(year, month, day))
}

export function yearPageName(locale: string, first: string, last: string) {
  const formatter = gregorian(locale, { year: 'numeric' })
  return typeof formatter.formatRange === 'function'
    ? formatter.formatRange(utc(Number(first)), utc(Number(last))).replace(/[\u2009\u202f]/g, ' ')
    : `${formatter.format(utc(Number(first)))} – ${formatter.format(utc(Number(last)))}`
}

export const yearPageFallback = (locale: string, first: string, last: string) =>
  `${yearName(locale, first)} – ${yearName(locale, last)}`

export const fieldName = (locale: string, field: 'month' | 'year') =>
  new Intl.DisplayNames(locale, { type: 'dateTimeField' }).of(field) ?? field

export const unitName = (locale: string, unit: Unit, value: string) =>
  unit === 'month' ? monthName(locale, value) : yearName(locale, value)

export async function withoutFormatRange(run: () => Promise<void>) {
  const prototype = Intl.DateTimeFormat.prototype as { formatRange?: unknown }
  const original = prototype.formatRange
  delete prototype.formatRange
  try {
    await run()
  } finally {
    prototype.formatRange = original
  }
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const warning = (...words: string[]) =>
  new RegExp(`^${words.map((word) => `(?=[^]*${escapeRegExp(word)})`).join('')}`)

export function MonthCells(props: {
  ns: any
  offset?: number
  gridProps?: Record<string, any>
  cellProps?: (entry: any) => Record<string, any>
}) {
  const { ns, offset = 0, gridProps = {}, cellProps } = props
  return (
    <ns.MonthGrid offset={offset} data-testid={`month-grid-${offset}`} {...gridProps}>
      {(grid: any) => (
        <ns.GridBody>
          {grid.rows.map((row: any[], index: number) => (
            <ns.GridRow key={index}>
              {row.map((entry: any) => (
                <ns.Cell key={entry.month} month={entry.month} {...cellProps?.(entry)}>
                  <ns.Month />
                </ns.Cell>
              ))}
            </ns.GridRow>
          ))}
        </ns.GridBody>
      )}
    </ns.MonthGrid>
  )
}

export function YearCells(props: {
  ns: any
  offset?: number
  gridProps?: Record<string, any>
  cellProps?: (entry: any) => Record<string, any>
}) {
  const { ns, offset = 0, gridProps = {}, cellProps } = props
  return (
    <ns.YearGrid offset={offset} data-testid={`year-grid-${offset}`} {...gridProps}>
      {(grid: any) => (
        <ns.GridBody>
          {grid.rows.map((row: any[], index: number) => (
            <ns.GridRow key={index}>
              {row.map((entry: any) => (
                <ns.Cell key={entry.year} year={entry.year} {...cellProps?.(entry)}>
                  <ns.Year />
                </ns.Cell>
              ))}
            </ns.GridRow>
          ))}
        </ns.GridBody>
      )}
    </ns.YearGrid>
  )
}

export interface UnitCalendarProps {
  ns: any
  unit: Unit
  rootProps?: Record<string, any>
  grids?: number
  nav?: boolean
  before?: boolean
  after?: boolean
  children?: React.ReactNode
}

export function UnitCalendar(props: UnitCalendarProps) {
  const {
    ns,
    unit,
    rootProps = {},
    grids = 1,
    nav = true,
    before = false,
    after = false,
    children,
  } = props
  const offsets = Array.from({ length: grids }, (_, offset) => offset)
  return (
    <div>
      {before ? <button type="button">before</button> : null}
      <ns.Root aria-label="Period" locale="en-US" today={TODAY} data-testid="root" {...rootProps}>
        {nav ? <ns.PrevButton data-testid="prev" /> : null}
        {nav ? <ns.NextButton data-testid="next" /> : null}
        {offsets.map((offset) => (
          <ns.Heading key={offset} offset={offset} data-testid={`heading-${offset}`} />
        ))}
        {nav && unit === 'month' ? <ns.ViewTrigger data-testid="view-trigger" /> : null}
        {unit === 'month'
          ? offsets.map((offset) => <MonthCells key={`m${offset}`} ns={ns} offset={offset} />)
          : null}
        {offsets.map((offset) => (
          <YearCells key={`y${offset}`} ns={ns} offset={offset} />
        ))}
        {children}
      </ns.Root>
      {after ? <button type="button">after</button> : null}
    </div>
  )
}

export function cell(value: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(
    `[role="gridcell"][data-value="${value}"]:not([aria-hidden])`,
  )
  if (!found) {
    throw new Error(`No visible cell for ${value}`)
  }
  return found
}

export const queryCell = (value: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${value}"]:not([aria-hidden])`)
export const allCells = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"]'))
export const cellValues = () => allCells().map((element) => element.getAttribute('data-value'))
export const tabStops = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]'))
export const withAttribute = (name: string) =>
  allCells()
    .filter((element) => element.hasAttribute(name))
    .map((element) => element.getAttribute('data-value'))
export const spaced = (text: string) => text.replace(/\s+/g, ' ')
export const heading = (offset = 0) =>
  spaced(screen.getByTestId(`heading-${offset}`).textContent ?? '')
export const rootElement = () => screen.getByTestId('root')
export const viewTrigger = () => screen.getByTestId('view-trigger')
export const prevButton = () => screen.getByTestId('prev')
export const nextButton = () => screen.getByTestId('next')
export const status = () => screen.getByRole('status').textContent
export const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())
export const hiddenInputs = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-hidden="true"]'))
export const namedInputs = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-hidden="true"][name]'))
export const calls = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call: any[]) => [call[0], call[1]?.reason])

export async function focusCell(value: string) {
  await act(() => cell(value).focus())
  expect(cell(value)).toHaveFocus()
}

export async function focusElement(element: HTMLElement) {
  await act(() => element.focus())
  expect(element).toHaveFocus()
}

export function seg(type: string, scope?: string): HTMLInputElement {
  const container = scope ? screen.getByTestId(scope) : document
  const found = container.querySelector<HTMLInputElement>(`input[data-type="${type}"]`)
  if (!found) {
    throw new Error(`No segment of type ${type}`)
  }
  return found
}

export const segmentTexts = (scope?: string) =>
  Array.from(
    (scope ? screen.getByTestId(scope) : document).querySelectorAll<HTMLInputElement>(
      'input[data-type]',
    ),
  ).map((element) => element.value)

export function beforeInput(target: HTMLElement, data: string) {
  return fireEvent(
    target,
    new InputEvent('beforeinput', {
      inputType: 'insertText',
      data,
      bubbles: true,
      cancelable: true,
    }),
  )
}

export async function typeInto(target: HTMLElement, text: string) {
  for (const character of text) {
    // eslint-disable-next-line no-await-in-loop
    await act(() => beforeInput(target, character))
  }
}

export async function focusSegment(type: string, scope?: string) {
  await act(() => seg(type, scope).focus())
  expect(seg(type, scope)).toHaveFocus()
}

export async function focusOut() {
  await act(() => (document.activeElement as HTMLElement | null)?.blur())
  expect(document.body).toHaveFocus()
}

export async function flushWarnings() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(50)
  })
}

export async function stubbedInputType(run: () => Promise<void>) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'type')!
  Object.defineProperty(HTMLInputElement.prototype, 'type', {
    configurable: true,
    get(this: HTMLInputElement) {
      return this.getAttribute('type') === 'month' ? 'text' : descriptor.get!.call(this)
    },
    set(this: HTMLInputElement, value: string) {
      descriptor.set!.call(this, value)
    },
  })
  try {
    await run()
  } finally {
    Object.defineProperty(HTMLInputElement.prototype, 'type', descriptor)
  }
}

export function UnitField(props: {
  ns: any
  rootProps?: Record<string, any>
  clear?: boolean
  after?: boolean
}) {
  const { ns, rootProps = {}, clear = false, after = false } = props
  return (
    <div>
      <ns.Root aria-label="Expiry" locale="en-US" today={TODAY} {...rootProps}>
        <ns.Input data-testid="input" />
        {clear ? <ns.Clear data-testid="clear" /> : null}
      </ns.Root>
      {after ? <button type="button">after</button> : null}
    </div>
  )
}

export interface UnitPickerProps {
  ns: any
  calendar: any
  unit: Unit
  range?: boolean
  rootProps?: Record<string, any>
  presets?: React.ReactNode
  field?: boolean
}

export function UnitPicker(props: UnitPickerProps) {
  const { ns, calendar, unit, range = false, rootProps = {}, presets = null, field = false } = props
  const picker = (
    <ns.Root locale="en-US" today={TODAY} {...rootProps}>
      <ns.Control data-testid="control" {...(field ? {} : { 'aria-label': 'Period' })}>
        {range ? (
          <>
            <ns.Input type="start" data-testid="start" />
            <ns.Separator data-testid="separator">–</ns.Separator>
            <ns.Input type="end" data-testid="end" />
          </>
        ) : (
          <ns.Input data-testid="input" />
        )}
        <ns.Clear data-testid="clear" />
        <ns.Trigger data-testid="trigger">Open</ns.Trigger>
      </ns.Control>
      <ns.Portal>
        <ns.Positioner>
          <ns.Popup data-testid="popup">
            {presets}
            <ns.Calendar data-testid="calendar">
              <calendar.PrevButton data-testid="prev" />
              <calendar.Heading data-testid="heading-0" />
              {unit === 'month' ? <calendar.ViewTrigger data-testid="view-trigger" /> : null}
              <calendar.NextButton data-testid="next" />
              {unit === 'month' ? <MonthCells ns={calendar} /> : null}
              <YearCells ns={calendar} />
            </ns.Calendar>
            <ns.Close>Close</ns.Close>
          </ns.Popup>
        </ns.Positioner>
      </ns.Portal>
    </ns.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root name="period" data-testid="field">
          <Field.Label>Period</Field.Label>
          {picker}
          <Field.Error data-testid="error" />
        </Field.Root>
      ) : (
        picker
      )}
      <button type="button" data-testid="outside">
        outside
      </button>
    </div>
  )
}

export const pickerTrigger = () => screen.getByTestId('trigger')
export const pickerDialog = () => screen.queryByRole('dialog')
export const pickerView = () => screen.getByTestId('calendar').getAttribute('data-view')

export async function openPicker(user: { click: (element: Element) => Promise<void> }) {
  await user.click(pickerTrigger())
  return screen.findByRole('dialog')
}

export interface CalendarUnitConfig {
  name: string
  unit: Unit
  ns: any
  sample: { first: string; afterFirst: string; second: string; third: string }
  current: string
  away: { rootProps: Record<string, any>; stop: string }
  maxBelowThird: string
  disabledProp: 'isMonthDisabled' | 'isYearDisabled'
  visibleChange: 'onVisibleYearChange'
}

export function describeCalendarUnit(config: CalendarUnitConfig) {
  const { ns, unit, sample, current } = config
  const { render, renderToString } = createRenderer()
  const Fixture = (props: Omit<UnitCalendarProps, 'ns' | 'unit'>) => (
    <UnitCalendar ns={ns} unit={unit} {...props} />
  )

  async function expectTabStop(rootProps: Record<string, any>, stop: string) {
    const { user } = await render(<Fixture nav={false} rootProps={rootProps} />)

    expect(tabStops()).toEqual([cell(stop)])
    await user.tab()
    expect(cell(stop)).toHaveFocus()
  }

  describe('selection', () => {
    it.each([
      { name: 'a click', key: null, reason: 'pointer' },
      { name: 'Enter', key: '{Enter}', reason: 'keyboard' },
      { name: 'Space', key: ' ', reason: 'keyboard' },
    ])(`selects a ${unit} with $name and reports $reason`, async ({ key, reason }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)
      expect(cell(sample.first)).toHaveAttribute('aria-selected', 'false')

      if (key) {
        await focusCell(sample.first)
        await user.keyboard(key)
      } else {
        await user.click(cell(sample.first))
      }
      expect(calls(onValueChange)).toEqual([[sample.first, reason]])
      expect(cell(sample.first)).toHaveAttribute('aria-selected', 'true')
      expect(cell(sample.first)).toHaveAttribute('data-selected')
    })

    it.each([
      { name: 'reports null', disallowEmptySelection: false, expected: [null], selected: 'false' },
      {
        name: 'keeps it with disallowEmptySelection',
        disallowEmptySelection: true,
        expected: [],
        selected: 'true',
      },
    ])(
      `pressing the selected ${unit} again $name`,
      async ({ disallowEmptySelection, expected, selected }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Fixture
            rootProps={{ defaultValue: sample.first, disallowEmptySelection, onValueChange }}
          />,
        )
        expect(cell(sample.first)).toHaveAttribute('aria-selected', 'true')

        await user.click(cell(sample.first))
        expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual(expected)
        expect(cell(sample.first)).toHaveAttribute('aria-selected', selected)
      },
    )

    it(`toggles ${unit}s with multiple and reports them ascending`, async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ multiple: true, onValueChange }} />)

      await user.click(cell(sample.third))
      await user.click(cell(sample.first))
      await user.click(cell(sample.third))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([
        [sample.third],
        [sample.first, sample.third],
        [sample.first],
      ])
      expect(cell(sample.first)).toHaveAttribute('aria-selected', 'true')
      expect(cell(sample.third)).toHaveAttribute('aria-selected', 'false')
      expect(rootElement()).toHaveAttribute('data-multiple')
    })

    it(`ignores a third ${unit} with maxSelected={2}`, async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fixture rootProps={{ multiple: true, maxSelected: 2, onValueChange }} />,
      )

      await user.click(cell(sample.first))
      await user.click(cell(sample.second))
      expect(onValueChange).toHaveBeenCalledTimes(2)
      await user.click(cell(sample.third))
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(cell(sample.third)).toHaveAttribute('aria-selected', 'false')
    })

    it('moves focus and selects nothing when readOnly', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fixture rootProps={{ readOnly: true, defaultValue: sample.second, onValueChange }} />,
      )
      expect(rootElement()).toHaveAttribute('data-readonly')

      await user.click(cell(sample.first))
      await focusCell(sample.first)
      await user.keyboard('{ArrowRight}')
      expect(cell(sample.afterFirst)).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell(sample.second)).toHaveAttribute('aria-selected', 'true')
    })

    it('makes every cell aria-disabled and ignores presses when disabled', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ disabled: true, onValueChange }} />)

      expect(allCells().length).toBeGreaterThan(0)
      expect(allCells().every((element) => element.getAttribute('aria-disabled') === 'true')).toBe(
        true,
      )
      expect(rootElement()).toHaveAttribute('data-disabled')
      await user.click(cell(sample.first))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell(sample.first)).not.toHaveAttribute('data-selected')
    })

    it('selects the tab stop of an empty calendar with Enter', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture nav={false} rootProps={{ onValueChange }} />)

      await user.tab()
      expect(cell(current)).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(calls(onValueChange)).toEqual([[current, 'keyboard']])
      expect(cell(current)).toHaveAttribute('aria-selected', 'true')
    })

    it('keeps the value when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Fixture rootProps={{ defaultValue: sample.first, onValueChange }} />,
      )

      await user.click(cell(sample.second))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(cell(sample.first)).toHaveAttribute('aria-selected', 'true')
      expect(cell(sample.second)).toHaveAttribute('aria-selected', 'false')
    })
  })

  describe('tab stop', () => {
    it(`re-enters with Tab on the ${unit} that last had focus`, async () => {
      const { user } = await render(
        <Fixture nav={false} after rootProps={{ defaultValue: sample.second }} />,
      )

      await focusCell(sample.first)
      await user.keyboard('{ArrowRight}')
      expect(cell(sample.afterFirst)).toHaveFocus()
      await user.tab()
      expect(screen.getByRole('button', { name: 'after' })).toHaveFocus()
      await user.tab({ shift: true })
      expect(cell(sample.afterFirst)).toHaveFocus()
    })

    it('gives the only tab stop to the selected one and enters there', async () => {
      await expectTabStop({ defaultValue: sample.second }, sample.second)
    })

    it('gives the only tab stop to the current one without a value', async () => {
      await expectTabStop({}, current)
    })

    it('gives the only tab stop to the first enabled one when the current one is not shown', async () => {
      await expectTabStop(config.away.rootProps, config.away.stop)
    })

    it(`keeps one tab stop when the tab stop ${unit} becomes disabled`, async () => {
      const { setProps } = await render(
        <Fixture nav={false} rootProps={{ defaultValue: sample.third }} />,
      )
      expect(tabStops()).toEqual([cell(sample.third)])

      await setProps({ rootProps: { defaultValue: sample.third, max: config.maxBelowThird } })
      expect(cell(sample.third)).toHaveAttribute('aria-disabled', 'true')
      expect(tabStops()).toHaveLength(1)
      expect(tabStops()[0]).not.toHaveAttribute('aria-disabled')
    })
  })

  describe('server', () => {
    it('renders the cells, the Heading and aria-labelledby with a value', async () => {
      const { container } = await renderToString(
        <Fixture rootProps={{ defaultValue: sample.second }} />,
      )
      const grid = container.querySelector('[role="grid"]') as HTMLElement
      const head = container.querySelector('[data-testid="heading-0"]') as HTMLElement
      expect(head.id).not.toBe('')
      expect(grid).toHaveAttribute('aria-labelledby', head.id)
      expect(
        container.querySelector(`[role="gridcell"][data-value="${sample.second}"]`),
      ).toHaveAttribute('aria-selected', 'true')
    })

    it('renders an empty grid without a value or today and fills it after mount', async () => {
      const { container, hydrate } = await renderToString(
        <Fixture rootProps={{ today: undefined }} />,
      )
      expect(container.querySelector('[role="grid"]')).not.toBe(null)
      expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(0)

      await hydrate()
      await settle()
      expect(allCells().length).toBeGreaterThan(0)
    })

    it('renders aria-current on the server with today', async () => {
      const { container } = await renderToString(<Fixture />)
      const marked = container.querySelectorAll('[aria-current="date"]')
      expect(marked).toHaveLength(1)
      expect(marked[0]).toHaveAttribute('data-value', current)
    })
  })

  describe('unmount', () => {
    it('fires nothing after unmount: no pending focus, no typeahead timer', async () => {
      const onHighlightChange = vi.fn()
      const onVisibleChange = vi.fn()
      const { user, unmount } = await render(
        <Fixture rootProps={{ onHighlightChange, [config.visibleChange]: onVisibleChange }} />,
      )
      await focusCell(sample.first)
      await user.keyboard(unit === 'month' ? 'j' : '2')
      await user.keyboard('{Shift>}{PageDown}{/Shift}')
      const highlightCalls = onHighlightChange.mock.calls.length
      const visibleCalls = onVisibleChange.mock.calls.length

      await expect(async () => {
        await expect(async () => {
          unmount()
          await realWait(TYPEAHEAD_RESET)
        }).not.toErrorDev()
      }).not.toWarnDev()
      expect(
        onHighlightChange.mock.calls
          .slice(highlightCalls)
          .every(([value]: any[]) => value === null),
      ).toBe(true)
      expect(onVisibleChange).toHaveBeenCalledTimes(visibleCalls)
    })

    it('selects and moves focus when remounted in Strict Mode', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <React.StrictMode>
          <Fixture rootProps={{ onValueChange }} />
        </React.StrictMode>,
      )

      await user.click(cell(sample.first))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([sample.first])
      await user.keyboard('{ArrowRight}')
      expect(cell(sample.afterFirst)).toHaveFocus()
    })
  })
}

export interface RangeCalendarUnitConfig {
  name: string
  unit: Unit
  ns: any
  sample: { start: string; afterStart: string; middle: string; end: string }
  unavailableProp: 'isMonthUnavailable' | 'isYearUnavailable'
  rangeStartLabel: string
  inputType: 'month' | 'number'
  fieldValue: string
  badRange: { start: string; end: string }
}

export function describeRangeCalendarUnit(config: RangeCalendarUnitConfig) {
  const { ns, unit, sample } = config
  const { render, renderToString } = createRenderer()
  const Fixture = (props: Omit<UnitCalendarProps, 'ns' | 'unit'>) => (
    <UnitCalendar ns={ns} unit={unit} {...props} />
  )
  const name = (value: string) => unitName('en-US', unit, value)
  const range = { start: sample.start, end: sample.end }

  describe('markup', () => {
    it('makes the grid aria-multiselectable', async () => {
      await render(<Fixture />)
      expect(screen.getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true')
    })

    it('sets aria-selected explicitly on every choosable cell', async () => {
      await render(<Fixture rootProps={{ defaultValue: range }} />)
      const choosable = allCells().filter((element) => !element.hasAttribute('aria-disabled'))
      expect(choosable.length).toBeGreaterThan(0)
      expect(choosable.every((element) => element.hasAttribute('aria-selected'))).toBe(true)
      expect(cell(sample.middle)).toHaveAttribute('aria-selected', 'true')
    })

    it('marks the Root with data-range', async () => {
      await render(<Fixture />)
      expect(rootElement()).toHaveAttribute('data-range')
    })

    it('marks a committed range with data-range-start, data-range-end and data-in-range', async () => {
      await render(<Fixture rootProps={{ defaultValue: range }} />)
      expect(withAttribute('data-range-start')).toEqual([sample.start])
      expect(withAttribute('data-range-end')).toEqual([sample.end])
      expect(withAttribute('data-in-range')).toContain(sample.middle)
      expect(withAttribute('data-in-range')).not.toContain(sample.start)
    })

    it('renders the status region empty', async () => {
      await render(<Fixture />)
      expect(screen.getByRole('status')).not.toBe(null)
      expect(status()).toBe('')
    })
  })

  describe('range selection', () => {
    it(`sets the anchor on the first press and the status says ${config.rangeStartLabel}`, async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

      await user.click(cell(sample.start))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell(sample.start)).toHaveAttribute('data-preview-start')
      expect(status()).toBe(config.rangeStartLabel.replace(`{${unit}}`, name(sample.start)))
    })

    it('commits once on the second press, ordered when the end is earlier', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

      await user.click(cell(sample.end))
      await user.click(cell(sample.start))
      expect(calls(onValueChange)).toEqual([[range, 'pointer']])
      expect(withAttribute('data-range-start')).toEqual([sample.start])
    })

    it('says the committed range in the status', async () => {
      const { user } = await render(<Fixture />)

      await user.click(cell(sample.start))
      await user.click(cell(sample.end))
      expect(status()).toBe(`${name(sample.start)} to ${name(sample.end)} selected`)
    })

    it('previews to the hovered cell', async () => {
      const { user } = await render(<Fixture />)

      await user.hover(cell(sample.end))
      expect(withAttribute('data-preview')).toEqual([])
      await user.click(cell(sample.start))
      await user.hover(cell(sample.end))
      expect(withAttribute('data-preview-start')).toEqual([sample.start])
      expect(withAttribute('data-preview-end')).toEqual([sample.end])
      expect(withAttribute('data-preview')).toContain(sample.middle)
    })

    it('previews with the arrow keys', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

      await focusCell(sample.start)
      await user.keyboard('{Enter}{ArrowRight}')
      expect(cell(sample.afterStart)).toHaveFocus()
      expect(withAttribute('data-preview')).toEqual([sample.start, sample.afterStart])
      await user.keyboard('{Enter}')
      expect(calls(onValueChange)).toEqual([
        [{ start: sample.start, end: sample.afterStart }, 'keyboard'],
      ])
    })

    it('cancels the anchor with Escape, which is consumed', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

      await user.click(cell(sample.start))
      expect(withAttribute('data-preview')).toEqual([sample.start])
      expect(await fireEvent.keyDown(cell(sample.start), { key: 'Escape' })).toBe(false)
      expect(withAttribute('data-preview')).toEqual([])
      expect(status()).toBe('Range selection canceled')
      await user.click(cell(sample.end))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not consume Escape without an anchor', async () => {
      await render(<Fixture />)

      await focusCell(sample.start)
      expect(await fireEvent.keyDown(cell(sample.start), { key: 'Escape' })).toBe(true)
    })

    it(`blocks the press on a cell ${config.unavailableProp} rejects for the anchor`, async () => {
      const onValueChange = vi.fn()
      const predicate = vi.fn(
        (value: string, anchor: string | null) => anchor === sample.start && value === sample.end,
      )
      const { user } = await render(
        <Fixture rootProps={{ onValueChange, [config.unavailableProp]: predicate }} />,
      )
      expect(cell(sample.end)).not.toHaveAttribute('data-unavailable')

      await user.click(cell(sample.start))
      expect(predicate).toHaveBeenCalledWith(sample.end, sample.start)
      expect(cell(sample.end)).toHaveAttribute('data-unavailable')
      await user.click(cell(sample.end))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(cell(sample.middle))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([
        { start: sample.start, end: sample.middle },
      ])
    })

    it(`makes the same ${unit} pressed twice a one-${unit} range`, async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

      await user.click(cell(sample.middle))
      await user.click(cell(sample.middle))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([
        { start: sample.middle, end: sample.middle },
      ])
      expect(cell(sample.middle)).toHaveAttribute('data-range-start')
      expect(cell(sample.middle)).toHaveAttribute('data-range-end')
    })

    it('starts a new anchor with a third press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

      await user.click(cell(sample.start))
      await user.click(cell(sample.middle))
      await user.click(cell(sample.end))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(withAttribute('data-preview')).toEqual([sample.end])
      expect(status()).toBe(config.rangeStartLabel.replace(`{${unit}}`, name(sample.end)))
    })
  })

  describe('forms', () => {
    it(`submits name-start and name-end from two ${config.inputType} inputs`, async () => {
      const { user } = await render(
        <form data-testid="form">
          <Fixture rootProps={{ name: 'period', defaultValue: range }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(
        (form.querySelector('input[name="period-start"]') as HTMLInputElement).getAttribute('type'),
      ).toBe(config.inputType)
      expect(
        (form.querySelector('input[name="period-end"]') as HTMLInputElement).getAttribute('type'),
      ).toBe(config.inputType)
      expect(submitted(form)).toEqual([
        ['period-start', sample.start],
        ['period-end', sample.end],
      ])

      await user.click(cell(sample.middle))
      await user.click(cell(sample.start))
      expect(submitted(form)).toEqual([
        ['period-start', sample.start],
        ['period-end', sample.middle],
      ])
    })

    it('blocks submission with required until a range is committed', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Fixture rootProps={{ name: 'period', required: true }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(false)

      await user.click(cell(sample.start))
      expect(form.checkValidity()).toBe(false)
      await user.click(cell(sample.end))
      expect(form.checkValidity()).toBe(true)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Fixture rootProps={{ name: 'period', defaultValue: range }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await user.click(cell(sample.middle))
      await user.click(cell(sample.end))
      expect(submitted(form)).toEqual([
        ['period-start', sample.middle],
        ['period-end', sample.end],
      ])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([
        ['period-start', sample.start],
        ['period-end', sample.end],
      ])
      expect(withAttribute('data-range-start')).toEqual([sample.start])
    })

    it(`gives Field's validate the interval ${config.fieldValue}`, async () => {
      const validate = vi.fn(() => null)
      const { user } = await render(
        <Field.Root name="period" validate={validate} validationMode="onBlur">
          <Field.Label>Period</Field.Label>
          <Fixture nav={false} after rootProps={{ 'aria-label': undefined }} />
        </Field.Root>,
      )

      await user.click(cell(sample.start))
      await user.click(cell(sample.end))
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(validate).toHaveBeenCalled()
      expect((validate.mock.calls.at(-1) as unknown[])[0]).toBe(config.fieldValue)
    })

    it('submits nothing when disabled', async () => {
      await render(
        <form data-testid="form">
          <Fixture rootProps={{ name: 'period', defaultValue: range, disabled: true }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })
  })

  describe('server', () => {
    it('renders the committed range on the server', async () => {
      const { container } = await renderToString(<Fixture rootProps={{ defaultValue: range }} />)
      const at = (value: string) =>
        container.querySelector(`[role="gridcell"][data-value="${value}"]`)
      expect(at(sample.start)).toHaveAttribute('data-range-start')
      expect(at(sample.end)).toHaveAttribute('data-range-end')
      expect(at(sample.middle)).toHaveAttribute('data-in-range')
    })

    it('hydrates with no mismatch', async () => {
      const { hydrate } = await renderToString(<Fixture rootProps={{ defaultValue: range }} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
          await settle()
        }).not.toErrorDev()
      }).not.toWarnDev()
      expect(cell(sample.middle)).toHaveAttribute('data-in-range')
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for a range end that is not the unit’s form and reads the range as null', async () => {
      await expect(async () => {
        await render(<Fixture rootProps={{ defaultValue: config.badRange }} />)
        await flushWarnings()
      }).toWarnDev(warning(config.name, 'value', config.badRange.end))
      expect(withAttribute('data-range-start')).toEqual([])
    })

    it('warns for value without onValueChange', async () => {
      await expect(async () => {
        await render(<Fixture rootProps={{ value: range }} />)
        await flushWarnings()
      }).toWarnDev(warning(config.name, 'onValueChange'))
    })
  })

  describe('unmount', () => {
    it('fires nothing after unmount with an anchor pending', async () => {
      const onValueChange = vi.fn()
      const { user, unmount } = await render(<Fixture rootProps={{ onValueChange }} />)
      await focusCell(sample.start)
      await user.keyboard('{Enter}{Shift>}{PageDown}{/Shift}')

      await expect(async () => {
        await expect(async () => {
          unmount()
          await realWait(TYPEAHEAD_RESET)
        }).not.toErrorDev()
      }).not.toWarnDev()
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
}
