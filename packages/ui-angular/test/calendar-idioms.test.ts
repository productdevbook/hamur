import { Component, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/calendar'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MonthCalendar } from '../src/month-calendar'
import { MonthRangeCalendar } from '../src/month-range-calendar'
import { RangeCalendar } from '../src/range-calendar'
import { YearCalendar } from '../src/year-calendar'
import { YearRangeCalendar } from '../src/year-range-calendar'
import { flush, render, screen } from './helpers'

type Unit = 'day' | 'month' | 'year'

interface Kind {
  name: string
  imports: readonly Type<unknown>[]
  /** The attribute prefix of the parts that have one per family: `Calendar`, `RangeCalendar`, ... */
  family: string
  unit: Unit
  range: boolean
  hiddenType: string
  today: string
  /** A value, and one on the same page that differs from it. */
  value: any
  other: any
  /** What a press of `first` (and, in a range, then of `second`) emits. */
  first: string
  second: string
  picked: any
  /** The value after `value`'s next one (ArrowRight). */
  next: string
  /** The values the form submits for `value`, by name `v`. */
  submitted: [string, string][]
  min: string
  max: string
  below: string
  above: string
  blocked: string
  unavailable: 'isDateUnavailable' | 'isMonthUnavailable' | 'isYearUnavailable'
  disabledFn: 'isDateDisabled' | 'isMonthDisabled' | 'isYearDisabled'
  highlighted: 'highlightedDate' | 'highlightedMonth' | 'highlightedYear'
  pageOutput: 'visibleMonthChange' | 'visibleYearChange'
  /** The heading and the grid parts the family has. */
  hasViewTrigger: boolean
  hasMonthGrid: boolean
  hasDay: boolean
  hasPeriodMonth: boolean
}

const KINDS: Kind[] = [
  {
    name: 'Calendar',
    imports: Calendar,
    family: 'Calendar',
    unit: 'day',
    range: false,
    hiddenType: 'date',
    today: '2026-11-07',
    value: '2026-11-10',
    other: '2026-11-20',
    first: '2026-11-20',
    second: '2026-11-20',
    picked: '2026-11-20',
    next: '2026-11-11',
    submitted: [['v', '2026-11-10']],
    min: '2026-11-05',
    max: '2026-11-25',
    below: '2026-11-04',
    above: '2026-11-26',
    blocked: '2026-11-12',
    unavailable: 'isDateUnavailable',
    disabledFn: 'isDateDisabled',
    highlighted: 'highlightedDate',
    pageOutput: 'visibleMonthChange',
    hasViewTrigger: true,
    hasMonthGrid: true,
    hasDay: true,
    hasPeriodMonth: true,
  },
  {
    name: 'RangeCalendar',
    imports: RangeCalendar,
    family: 'RangeCalendar',
    unit: 'day',
    range: true,
    hiddenType: 'date',
    today: '2026-11-07',
    value: { start: '2026-11-10', end: '2026-11-13' },
    other: { start: '2026-11-17', end: '2026-11-20' },
    first: '2026-11-20',
    second: '2026-11-17',
    picked: { start: '2026-11-17', end: '2026-11-20' },
    next: '2026-11-11',
    submitted: [
      ['v-start', '2026-11-10'],
      ['v-end', '2026-11-13'],
    ],
    min: '2026-11-05',
    max: '2026-11-25',
    below: '2026-11-04',
    above: '2026-11-26',
    blocked: '2026-11-12',
    unavailable: 'isDateUnavailable',
    disabledFn: 'isDateDisabled',
    highlighted: 'highlightedDate',
    pageOutput: 'visibleMonthChange',
    hasViewTrigger: true,
    hasMonthGrid: true,
    hasDay: true,
    hasPeriodMonth: true,
  },
  {
    name: 'MonthCalendar',
    imports: MonthCalendar,
    family: 'MonthCalendar',
    unit: 'month',
    range: false,
    hiddenType: 'month',
    today: '2026-11-07',
    value: '2026-11',
    other: '2026-08',
    first: '2026-08',
    second: '2026-08',
    picked: '2026-08',
    next: '2026-12',
    submitted: [['v', '2026-11']],
    min: '2026-03',
    max: '2026-10',
    below: '2026-02',
    above: '2026-11',
    blocked: '2026-09',
    unavailable: 'isMonthUnavailable',
    disabledFn: 'isMonthDisabled',
    highlighted: 'highlightedMonth',
    pageOutput: 'visibleYearChange',
    hasViewTrigger: true,
    hasMonthGrid: true,
    hasDay: false,
    hasPeriodMonth: true,
  },
  {
    name: 'MonthRangeCalendar',
    imports: MonthRangeCalendar,
    family: 'MonthRangeCalendar',
    unit: 'month',
    range: true,
    hiddenType: 'month',
    today: '2026-11-07',
    value: { start: '2026-02', end: '2026-05' },
    other: { start: '2026-08', end: '2026-09' },
    first: '2026-09',
    second: '2026-08',
    picked: { start: '2026-08', end: '2026-09' },
    next: '2026-03',
    submitted: [
      ['v-start', '2026-02'],
      ['v-end', '2026-05'],
    ],
    min: '2026-03',
    max: '2026-10',
    below: '2026-02',
    above: '2026-11',
    blocked: '2026-12',
    unavailable: 'isMonthUnavailable',
    disabledFn: 'isMonthDisabled',
    highlighted: 'highlightedMonth',
    pageOutput: 'visibleYearChange',
    hasViewTrigger: true,
    hasMonthGrid: true,
    hasDay: false,
    hasPeriodMonth: true,
  },
  {
    name: 'YearCalendar',
    imports: YearCalendar,
    family: 'YearCalendar',
    unit: 'year',
    range: false,
    hiddenType: 'number',
    today: '2026-11-07',
    value: '2026',
    other: '2024',
    first: '2024',
    second: '2024',
    picked: '2024',
    next: '2027',
    submitted: [['v', '2026']],
    min: '2022',
    max: '2028',
    below: '',
    above: '2029',
    blocked: '2023',
    unavailable: 'isYearUnavailable',
    disabledFn: 'isYearDisabled',
    highlighted: 'highlightedYear',
    pageOutput: 'visibleYearChange',
    hasViewTrigger: false,
    hasMonthGrid: false,
    hasDay: false,
    hasPeriodMonth: false,
  },
  {
    name: 'YearRangeCalendar',
    imports: YearRangeCalendar,
    family: 'YearRangeCalendar',
    unit: 'year',
    range: true,
    hiddenType: 'number',
    today: '2026-11-07',
    value: { start: '2022', end: '2024' },
    other: { start: '2025', end: '2027' },
    first: '2027',
    second: '2025',
    picked: { start: '2025', end: '2027' },
    next: '2023',
    submitted: [
      ['v-start', '2022'],
      ['v-end', '2024'],
    ],
    min: '2022',
    max: '2028',
    below: '',
    above: '2029',
    blocked: '2027',
    unavailable: 'isYearUnavailable',
    disabledFn: 'isYearDisabled',
    highlighted: 'highlightedYear',
    pageOutput: 'visibleYearChange',
    hasViewTrigger: false,
    hasMonthGrid: false,
    hasDay: false,
    hasPeriodMonth: false,
  },
]

/** The parts that sit in a Root, with the grids of the family. */
function body(kind: Kind, extra = '') {
  const f = kind.family
  const day = `
    <table hamur${f}Grid #grid="hamurCalendarGrid" data-testid="grid">
      <thead hamur${f}GridHeader data-testid="head">
        <tr hamur${f}GridRow>
          @for (weekday of grid.weekdays(); track weekday.index) {
            <th hamur${f}HeaderCell [weekday]="weekday.index"></th>
          }
        </tr>
      </thead>
      <tbody hamur${f}GridBody>
        @for (week of grid.weeks(); track $index) {
          <tr hamur${f}GridRow>
            @for (day of week; track day.date) {
              <td hamur${f}Cell [date]="day.date"><span hamur${f}Day></span></td>
            }
          </tr>
        }
      </tbody>
    </table>`
  const month = `
    <table hamur${f}MonthGrid #months="hamurCalendarMonthGrid" data-testid="month-grid">
      <tbody hamur${f}GridBody>
        @for (row of months.rows(); track $index) {
          <tr hamur${f}GridRow>
            @for (entry of row; track entry.month) {
              <td hamur${f}Cell [month]="entry.month"><span hamur${f}Month></span></td>
            }
          </tr>
        }
      </tbody>
    </table>`
  const year = `
    <table hamur${f}YearGrid #years="hamurCalendarYearGrid" data-testid="year-grid">
      <tbody hamur${f}GridBody>
        @for (row of years.rows(); track $index) {
          <tr hamur${f}GridRow>
            @for (entry of row; track entry.year) {
              <td hamur${f}Cell [year]="entry.year"><span hamur${f}Year></span></td>
            }
          </tr>
        }
      </tbody>
    </table>`
  return `
    <button hamur${f}PrevButton data-testid="prev"></button>
    <h2 hamur${f}Heading data-testid="heading"></h2>
    ${kind.hasViewTrigger ? `<button hamur${f}ViewTrigger data-testid="view"></button>` : ''}
    <button hamur${f}NextButton data-testid="next"></button>
    ${extra}
    ${kind.unit === 'day' ? day : ''}${kind.hasMonthGrid ? month : ''}${year}`
}

const cellOf = (value: string) => document.querySelector<HTMLElement>(`td[data-value="${value}"]`)!
const hiddenOf = (root: HTMLElement) => {
  const inputs: HTMLInputElement[] = []
  for (let node = root.nextElementSibling; node; node = node.nextElementSibling) {
    if (node.tagName === 'INPUT') inputs.push(node as HTMLInputElement)
  }
  return inputs
}
const valuesOf = (root: HTMLElement) => hiddenOf(root).map((input) => input.value)
const entriesOf = () =>
  new Set(
    Array.from(document.querySelectorAll<HTMLInputElement>('input[name="v"]'))
      .map((input) => input.value)
      .filter(Boolean),
  )
const statusOf = (root: HTMLElement) => {
  let node = root.nextElementSibling
  while (node && node.getAttribute('role') !== 'status') node = node.nextElementSibling
  return node as HTMLElement
}

describe.each(KINDS)('$name idioms', (kind) => {
  const f = kind.family
  const root = `hamur${f}Root`
  const warn = vi.spyOn(console, 'warn')

  beforeEach(() => {
    reset()
    warn.mockImplementation(() => {})
  })
  afterEach(() => {
    warn.mockReset()
  })

  it('exposes the parts through exportAs with their state', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        #r="${root}"
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        disabled
        readOnly
      >
        ${body(kind)}
        <output data-testid="out"
          >{{ r.state().empty }}|{{ r.state().disabled }}|{{ r.state().readOnly }}|{{
            r.state().view
          }}|{{ r.state().range }}</output
        >
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(`false|true|true|${kind.unit}|${kind.range}`)
  })

  it('exposes the data of the shown grid through the directive', async () => {
    const data =
      kind.unit === 'day'
        ? '{{ grid.label() }}|{{ grid.month() }}|{{ grid.weeks().length > 0 }}|{{ grid.weekdays().length }}'
        : kind.unit === 'month'
          ? '{{ months.label() }}|{{ months.year() }}|{{ months.rows().length > 0 }}|{{ months.rows()[0].length }}'
          : '{{ years.label() }}|{{ years.first() }}|{{ years.last() }}|{{ years.rows().length > 0 }}'
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}" [defaultValue]="v">
        ${body(kind, `<output data-testid="data">${data}</output>`)}
      </div>`,
    })(Host)
    await render(Host)
    const parts = screen.getByTestId('data').textContent!.split('|')
    expect(parts[0]).toBe(screen.getByTestId('heading').textContent)
    if (kind.unit === 'day') {
      expect(parts.slice(1)).toEqual(['2026-11', 'true', '7'])
      expect(screen.getAllByRole('columnheader')).toHaveLength(7)
    } else if (kind.unit === 'month') {
      expect(parts.slice(1)).toEqual(['2026', 'true', '4'])
    } else {
      expect(parts[0]).toContain(parts[1])
      expect(parts[0]).toContain(parts[2])
      expect(parts[3]).toBe('true')
    }
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    class Host {
      color = color
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        today="${kind.today}"
        [defaultValue]="v"
        data-testid="root"
      >
        <button
          hamur${f}PrevButton
          aria-label="Back"
          class="p"
          title="prev"
          data-testid="prev"
        ></button>
        <h2 hamur${f}Heading class="h" data-testid="heading"></h2>
        <button hamur${f}NextButton data-testid="next"></button>
        ${
          kind.unit === 'day'
            ? `<table hamur${f}Grid #grid="hamurCalendarGrid" class="g" data-testid="grid">
                <tbody hamur${f}GridBody class="b">
                  @for (week of grid.weeks(); track $index) {
                    <tr hamur${f}GridRow class="r">
                      @for (day of week; track day.date) {
                        <td hamur${f}Cell [date]="day.date" class="c" title="cell"><span hamur${f}Day class="d"></span></td>
                      }
                    </tr>
                  }
                </tbody>
              </table>`
            : kind.unit === 'month'
              ? `<table hamur${f}MonthGrid #months="hamurCalendarMonthGrid" class="g" data-testid="grid">
                <tbody hamur${f}GridBody class="b">
                  @for (row of months.rows(); track $index) {
                    <tr hamur${f}GridRow class="r">
                      @for (entry of row; track entry.month) {
                        <td hamur${f}Cell [month]="entry.month" class="c" title="cell"><span hamur${f}Month class="d"></span></td>
                      }
                    </tr>
                  }
                </tbody>
              </table>`
              : `<table hamur${f}YearGrid #years="hamurCalendarYearGrid" class="g" data-testid="grid">
                <tbody hamur${f}GridBody class="b">
                  @for (row of years.rows(); track $index) {
                    <tr hamur${f}GridRow class="r">
                      @for (entry of row; track entry.year) {
                        <td hamur${f}Cell [year]="entry.year" class="c" title="cell"><span hamur${f}Year class="d"></span></td>
                      }
                    </tr>
                  }
                </tbody>
              </table>`
        }
      </div>`,
    })(Host)
    await render(Host)
    const el = screen.getByTestId('root')
    expect(el).toHaveClass('a', 'b')
    expect(el.style.color).toBe('red')
    expect(el).toHaveAttribute('data-extra', 'x')
    expect(el).toHaveAttribute('data-bound', 'red')
    expect(el).toHaveAttribute('role', 'group')
    expect(el).toHaveAttribute('aria-label', 'Value')
    expect(el).not.toHaveAttribute(root.toLowerCase())
    expect(screen.getByTestId('prev')).toHaveAttribute('aria-label', 'Back')
    expect(screen.getByTestId('prev')).toHaveAttribute('title', 'prev')
    expect(screen.getByTestId('prev')).toHaveClass('p')
    expect(screen.getByTestId('prev')).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('heading')).toHaveClass('h')
    expect(screen.getByTestId('grid')).toHaveClass('g')
    expect(screen.getByTestId('grid')).toHaveAttribute('role', 'grid')
    const cell = cellOf(kind.value.start ?? kind.value)
    expect(cell).toHaveClass('c')
    expect(cell).toHaveAttribute('title', 'cell')
    expect(cell).toHaveAttribute('role', 'gridcell')
    expect(cell.querySelector('span')).toHaveClass('d')
    expect(document.querySelector('tbody')).toHaveClass('b')
    expect(document.querySelector('tbody > tr')).toHaveClass('r')
    color.set('blue')
    await flush()
    expect(el.style.color).toBe('blue')
    expect(el).toHaveAttribute('data-bound', 'blue')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    const view = kind.hasViewTrigger
      ? `<button hamur${f}ViewTrigger [className]="viewCls" [styleFn]="viewSty" data-testid="view"></button>`
      : ''
    const period =
      kind.unit === 'day'
        ? `<span hamur${f}Day [className]="dayCls" [styleFn]="daySty"></span>`
        : kind.unit === 'month'
          ? `<span hamur${f}Month [className]="dayCls" [styleFn]="daySty"></span>`
          : `<span hamur${f}Year [className]="dayCls" [styleFn]="daySty"></span>`
    const cellValue =
      kind.unit === 'day'
        ? '[date]="day"'
        : kind.unit === 'month'
          ? '[month]="day"'
          : '[year]="day"'
    const gridTag = kind.unit === 'day' ? 'Grid' : kind.unit === 'month' ? 'MonthGrid' : 'YearGrid'
    class Host {
      v = kind.value
      day = kind.value.start ?? kind.value
      cls = (state: { empty: boolean; view: string }) => `r-${state.empty}-${state.view}`
      sty = (state: { empty: boolean }) => ({ '--seen': String(state.empty) })
      navCls = (state: { disabled: boolean }) => `n-${state.disabled}`
      navSty = (state: { disabled: boolean }) => ({ '--off': String(state.disabled) })
      headCls = () => 'heading'
      headSty = () => ({ '--heading': '1' })
      viewCls = (state: { view: string; disabled: boolean }) => `v-${state.view}-${state.disabled}`
      viewSty = (state: { view: string }) => ({ '--view': state.view })
      gridCls = () => 'grid'
      gridSty = () => ({ '--grid': '1' })
      plainCls = () => 'plain'
      cellCls = (state: { selected: boolean; disabled: boolean }) =>
        `c-${state.selected}-${state.disabled}`
      cellSty = (state: { selected: boolean }) => ({ '--selected': String(state.selected) })
      dayCls = (state: { selected: boolean }) => `d-${state.selected}`
      daySty = (state: { selected: boolean }) => ({ '--d': String(state.selected) })
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <button
          hamur${f}PrevButton
          [className]="navCls"
          [styleFn]="navSty"
          data-testid="prev"
        ></button>
        <h2 hamur${f}Heading [className]="headCls" [styleFn]="headSty" data-testid="heading"></h2>
        ${view}
        <button hamur${f}NextButton [className]="navCls" data-testid="next"></button>
        <table hamur${f}${gridTag} [className]="gridCls" [styleFn]="gridSty" data-testid="grid">
          <tbody hamur${f}GridBody [className]="plainCls" data-testid="body">
            <tr hamur${f}GridRow [className]="plainCls" data-testid="row">
              <td
                hamur${f}Cell
                ${cellValue}
                [className]="cellCls"
                [styleFn]="cellSty"
                data-testid="cell"
              >
                ${period}
              </td>
            </tr>
          </tbody>
        </table>
      </div>`,
    })(Host)
    await render(Host)
    const el = screen.getByTestId('root')
    expect(el).toHaveClass(`r-false-${kind.unit}`)
    expect(el.style.getPropertyValue('--seen')).toBe('false')
    expect(screen.getByTestId('prev')).toHaveClass('n-false')
    expect(screen.getByTestId('prev').style.getPropertyValue('--off')).toBe('false')
    expect(screen.getByTestId('next')).toHaveClass('n-false')
    expect(screen.getByTestId('heading')).toHaveClass('heading')
    expect(screen.getByTestId('heading').style.getPropertyValue('--heading')).toBe('1')
    if (kind.hasViewTrigger) {
      expect(screen.getByTestId('view')).toHaveClass(`v-${kind.unit}-false`)
      expect(screen.getByTestId('view').style.getPropertyValue('--view')).toBe(kind.unit)
    }
    expect(screen.getByTestId('grid')).toHaveClass('grid')
    expect(screen.getByTestId('grid').style.getPropertyValue('--grid')).toBe('1')
    expect(screen.getByTestId('body')).toHaveClass('plain')
    expect(screen.getByTestId('row')).toHaveClass('plain')
    expect(screen.getByTestId('cell')).toHaveClass('c-true-false')
    expect(screen.getByTestId('cell').style.getPropertyValue('--selected')).toBe('true')
    expect(screen.getByTestId('cell').firstElementChild).toHaveClass('d-true')
    expect(screen.getByTestId('cell').firstElementChild!.getAttribute('style')).toContain('--d')
  })

  it('renders the hidden inputs and the status as the next siblings of the Root', async () => {
    const refs: (HTMLInputElement | null)[] = []
    class Host {
      v = kind.value
      ref = (element: HTMLInputElement | null) => refs.push(element)
    }
    Component({
      imports: [kind.imports],
      template: `<form id="f"></form>
        <div
          ${root}
          id="mine"
          aria-label="Value"
          name="v"
          form="f"
          required
          readOnly
          today="${kind.today}"
          [defaultValue]="v"
          [inputRef]="ref"
          data-testid="root"
        >
          ${body(kind)}
        </div>
        <p data-testid="after"></p>`,
    })(Host)
    await render(Host)
    const el = screen.getByTestId('root')
    const inputs = hiddenOf(el)
    expect(inputs).toHaveLength(kind.range ? 2 : 1)
    const [hidden] = inputs
    expect(el).toHaveAttribute('id', 'mine')
    expect(hidden).toHaveAttribute('name', kind.range ? 'v-start' : 'v')
    expect(hidden).toHaveAttribute('form', 'f')
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('tabindex', '-1')
    expect(hidden).toBeRequired()
    expect(hidden).toHaveAttribute('readonly')
    expect(hidden.type).toBe(kind.hiddenType)
    expect(inputs.map((input) => input.value)).toEqual(kind.submitted.map(([, value]) => value))
    if (kind.range) {
      expect(inputs[1]).toHaveAttribute('name', 'v-end')
      expect(inputs[1]).toHaveAttribute('form', 'f')
    }
    expect(refs).toContain(hidden)
    const status = statusOf(el)
    expect(status.tagName).toBe('SPAN')
    expect(status).toHaveAttribute('role', 'status')
    expect(status.nextElementSibling).toBe(screen.getByTestId('after'))
    for (const name of ['data-required', 'data-readonly']) {
      expect(el).toHaveAttribute(name)
    }
    expect(el).toHaveAttribute('data-view', kind.unit)
    expect(el.hasAttribute('data-range')).toBe(kind.range)
    expect(el).not.toHaveAttribute('data-empty')
    expect(el).not.toHaveAttribute('data-disabled')
    expect(el).not.toHaveAttribute('aria-invalid')
    expect(el).not.toHaveAttribute('aria-describedby')
  })

  it('names the group, and drops the hidden input id once it has a name', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${root} id="g" aria-label="Value" today="${kind.today}" data-testid="root">
          ${body(kind)}
        </div>
        <div
          ${root}
          id="h"
          aria-label="Other"
          name="n"
          today="${kind.today}"
          data-testid="named"
        ></div>`,
    })(Host)
    await render(Host)
    const el = screen.getByTestId('root')
    const [hidden] = hiddenOf(el)
    expect(hidden).toHaveAttribute('id', 'g-hidden-input')
    expect(hidden.style.position).toBe('fixed')
    const [named] = hiddenOf(screen.getByTestId('named'))
    expect(named).not.toHaveAttribute('id')
    expect(named.style.position).not.toBe('fixed')
    const heading = screen.getByTestId('heading')
    expect(heading.id).not.toBe('')
    expect(heading).toHaveAttribute('aria-live', 'polite')
    expect(heading).toHaveAttribute('aria-atomic', 'true')
    const grid =
      kind.unit === 'day'
        ? screen.getByTestId('grid')
        : kind.unit === 'month'
          ? screen.getByTestId('month-grid')
          : screen.getByTestId('year-grid')
    expect(grid).toHaveAttribute('aria-labelledby', heading.id)
    expect(grid).toHaveAttribute('aria-label', heading.textContent!)
  })

  it('emits a press with its reason and event, and shows the selection', async () => {
    class Host {
      v = kind.value
      changes: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        name="v"
        today="${kind.today}"
        [defaultValue]="v"
        (valueChange)="changes.push($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    expect(cellOf(kind.range ? kind.value.start : kind.value)).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(cellOf(kind.first))
    await flush()
    if (kind.range) {
      expect(component.changes).toHaveLength(0)
      expect(statusOf(screen.getByTestId('root')).textContent).not.toBe('')
      await user.click(cellOf(kind.second))
      await flush()
    }
    expect(component.changes).toHaveLength(1)
    expect(component.changes[0].value).toEqual(kind.picked)
    expect(component.changes[0].details.reason).toBe('pointer')
    expect(component.changes[0].details.event).toBeInstanceOf(Event)
    const inputs = hiddenOf(screen.getByTestId('root'))
    expect(inputs.map((input) => input.value)).toEqual(
      kind.range ? [kind.picked.start, kind.picked.end] : [kind.picked],
    )
    expect(cellOf(kind.range ? kind.picked.start : kind.picked)).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(cellOf(kind.range ? kind.picked.start : kind.picked)).toHaveAttribute('data-selected')
  })

  it('selects with the keyboard and moves focus with the arrows', async () => {
    class Host {
      v = kind.value
      changes: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        (valueChange)="changes.push($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const start = kind.range ? kind.value.start : kind.value
    cellOf(start).focus()
    expect(cellOf(start)).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(cellOf(kind.next)).toHaveFocus()
    expect(cellOf(kind.next)).toHaveAttribute('tabindex', '0')
    expect(cellOf(start)).toHaveAttribute('tabindex', '-1')
    await user.keyboard('{ArrowLeft}')
    await flush()
    expect(cellOf(start)).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{Enter}')
    await flush()
    if (!kind.range) {
      expect(component.changes.at(-1).value).toBe(kind.next)
      expect(component.changes.at(-1).details.reason).toBe('keyboard')
    } else {
      expect(component.changes).toHaveLength(0)
      expect(statusOf(screen.getByTestId('root')).textContent).not.toBe('')
    }
  })

  it('follows a controlled value and keeps it when the change is cancelled', async () => {
    class Host {
      value = signal<any>(kind.value)
      accept = false
      take(event: { value: any; details: { cancel(): void } }) {
        if (this.accept) {
          this.value.set(event.value)
        } else {
          event.details.cancel()
        }
      }
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        name="v"
        today="${kind.today}"
        [value]="value()"
        (valueChange)="take($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const values = () => valuesOf(screen.getByTestId('root'))
    const flat = (value: any) => (kind.range ? [value.start, value.end] : [value])
    expect(values()).toEqual(flat(kind.value))
    component.value.set(kind.other)
    await flush()
    expect(values()).toEqual(flat(kind.other))
    await user.click(cellOf(kind.first))
    if (kind.range) await user.click(cellOf(kind.second))
    await flush()
    expect(values()).toEqual(flat(kind.other))
    component.accept = true
    await user.click(cellOf(kind.value.start ?? kind.value))
    if (kind.range) await user.click(cellOf(kind.value.end))
    await flush()
    expect(values()).toEqual(flat(component.value()))
    expect(component.value()).toEqual(kind.value)
    component.value.set(null)
    await flush()
    expect(values()).toEqual(kind.range ? ['', ''] : [''])
    expect(screen.getByTestId('root')).toHaveAttribute('data-empty')
  })

  it('previews and announces a range, and does nothing else for a single value', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}" data-testid="root">
        ${body(kind)}
      </div>`,
    })(Host)
    const { user } = await render(Host)
    await user.click(cellOf(kind.first))
    await flush()
    const status = statusOf(screen.getByTestId('root'))
    if (kind.range) {
      expect(status.textContent).not.toBe('')
      await user.hover(cellOf(kind.second))
      await flush()
      expect(cellOf(kind.second)).toHaveAttribute('data-preview')
      await user.keyboard('{Escape}')
      await flush()
    } else {
      expect(status.textContent).toBe('')
      expect(cellOf(kind.first)).toHaveAttribute('data-selected')
    }
  })

  it('pages with Previous and Next, reports the page and keeps it when cancelled', async () => {
    class Host {
      v = kind.value
      pages: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        (${kind.pageOutput})="pages.push($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const heading = screen.getByTestId('heading').textContent
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.pages).toHaveLength(1)
    expect(component.pages[0].details.reason).toBe('pointer')
    expect(typeof component.pages[0].value).toBe('string')
    expect(screen.getByTestId('heading').textContent).not.toBe(heading)
    await user.click(screen.getByTestId('prev'))
    await flush()
    expect(component.pages).toHaveLength(2)
    expect(screen.getByTestId('heading').textContent).toBe(heading)
  })

  it('keeps the page when a change of it is cancelled, and follows a controlled one', async () => {
    const key = kind.unit === 'day' ? 'visibleMonth' : 'visibleYear'
    const start = kind.unit === 'day' ? '2026-11' : '2026'
    const later = kind.unit === 'day' ? '2027-02' : '2030'
    class Host {
      page = signal<string>(start)
      take(event: { details: { cancel(): void } }) {
        event.details.cancel()
      }
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [${key}]="page()"
        (${kind.pageOutput})="take($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const heading = screen.getByTestId('heading').textContent
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(screen.getByTestId('heading').textContent).toBe(heading)
    component.page.set(later)
    await flush()
    expect(screen.getByTestId('heading').textContent).not.toBe(heading)
  })

  it('disables Previous and Next at the bounds with aria-disabled and keeps them focusable', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        min="${kind.min}"
        max="${kind.max}"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    await render(Host)
    const next = screen.getByTestId('next')
    const prev = screen.getByTestId('prev')
    if (kind.below) expect(cellOf(kind.below)).toHaveAttribute('aria-disabled', 'true')
    expect(cellOf(kind.above)).toHaveAttribute('data-disabled')
    expect(cellOf(kind.min)).not.toHaveAttribute('data-disabled')
    expect(cellOf(kind.max)).not.toHaveAttribute('data-disabled')
    for (const button of [prev, next]) {
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).toHaveAttribute('data-disabled')
      expect(button).not.toBeDisabled()
      button.focus()
      expect(button).toHaveFocus()
    }
  })

  it('shows the views the ViewTrigger cycles through, and reports each with its reason', async () => {
    if (!kind.hasViewTrigger) return
    class Host {
      v = kind.value
      views: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        (viewChange)="views.push($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const trigger = screen.getByTestId('view')
    expect(trigger).toHaveAttribute('type', 'button')
    expect(trigger).toHaveAttribute('data-view', kind.unit)
    expect(trigger.getAttribute('aria-label')).toMatch(/choose/i)
    await user.click(trigger)
    await flush()
    expect(component.views).toHaveLength(1)
    expect(component.views[0].details.reason).toBe('pointer')
    const shown = component.views[0].value
    expect(shown).not.toBe(kind.unit)
    expect(screen.getByTestId('root')).toHaveAttribute('data-view', shown)
    expect(trigger).toHaveAttribute('data-view', shown)
    expect(screen.getByTestId(shown === 'year' ? 'year-grid' : 'month-grid')).toBeInTheDocument()
    if (kind.unit === 'day') {
      expect(screen.queryByTestId('grid')).toBeNull()
    }
  })

  it('shows a finer view when a month or a year of a coarser one is pressed', async () => {
    if (kind.unit === 'year') return
    class Host {
      v = kind.value
      views: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        defaultView="${kind.unit === 'day' ? 'month' : 'year'}"
        (viewChange)="views.push($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute(
      'data-view',
      kind.unit === 'day' ? 'month' : 'year',
    )
    await user.click(document.querySelector<HTMLElement>('td[data-value]')!)
    await flush()
    expect(component.views).toHaveLength(1)
    expect(component.views[0].value).toBe(kind.unit === 'day' ? 'day' : 'month')
    expect(component.views[0].details.reason).toBe('pointer')
  })

  it('renders default content, which content written in the template replaces', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}" [defaultValue]="v">
        <h2 hamur${f}Heading data-testid="default-heading"></h2>
        <h2 hamur${f}Heading data-testid="own-heading">Mine</h2>
        ${
          kind.unit === 'day'
            ? `<table hamur${f}Grid #grid="hamurCalendarGrid">
                <thead hamur${f}GridHeader>
                  <tr hamur${f}GridRow>
                    <th hamur${f}HeaderCell [weekday]="0" data-testid="weekday"></th>
                    <th hamur${f}HeaderCell [weekday]="1" data-testid="own-weekday">M</th>
                  </tr>
                </thead>
                <tbody hamur${f}GridBody>
                  @for (week of grid.weeks(); track $index) {
                    <tr hamur${f}GridRow>
                      @for (day of week; track day.date) {
                        <td hamur${f}Cell [date]="day.date">
                          @if (day.date === '${kind.value.start ?? kind.value}') {
                            <span hamur${f}Day data-testid="own-period">own</span>
                          } @else {
                            <span hamur${f}Day></span>
                          }
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>`
            : kind.unit === 'month'
              ? `<table hamur${f}MonthGrid #months="hamurCalendarMonthGrid">
                <tbody hamur${f}GridBody>
                  @for (row of months.rows(); track $index) {
                    <tr hamur${f}GridRow>
                      @for (entry of row; track entry.month) {
                        <td hamur${f}Cell [month]="entry.month">
                          @if (entry.month === '${kind.value.start ?? kind.value}') {
                            <span hamur${f}Month data-testid="own-period">own</span>
                          } @else {
                            <span hamur${f}Month data-testid="period"></span>
                          }
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>`
              : `<table hamur${f}YearGrid #years="hamurCalendarYearGrid">
                <tbody hamur${f}GridBody>
                  @for (row of years.rows(); track $index) {
                    <tr hamur${f}GridRow>
                      @for (entry of row; track entry.year) {
                        <td hamur${f}Cell [year]="entry.year">
                          @if (entry.year === '${kind.value.start ?? kind.value}') {
                            <span hamur${f}Year data-testid="own-period">own</span>
                          } @else {
                            <span hamur${f}Year data-testid="period"></span>
                          }
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>`
        }
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('default-heading').textContent).not.toBe('')
    expect(screen.getByTestId('own-heading').textContent).toBe('Mine')
    expect(screen.getByTestId('own-period').textContent).toBe('own')
    if (kind.unit === 'day') {
      expect(screen.getByTestId('weekday').textContent).toBe('Sun')
      expect(screen.getByTestId('own-weekday').textContent).toBe('M')
      expect(screen.getByTestId('weekday')).toHaveAttribute('scope', 'col')
      expect(screen.getByTestId('weekday')).toHaveAttribute('abbr', 'Sunday')
      expect(screen.getByTestId('weekday')).toHaveAttribute('aria-label', 'Sunday')
      expect(cellOf('2026-11-12').querySelector('span')!.textContent).toBe('12')
    } else {
      expect(screen.getAllByTestId('period')[0].textContent).not.toBe('')
    }
  })

  it('renders an ng-template content and a children function of a grid', async () => {
    const gridName = kind.unit === 'day' ? 'Grid' : kind.unit === 'month' ? 'MonthGrid' : 'YearGrid'
    const cellInput = kind.unit === 'day' ? 'date' : kind.unit
    const rowsOf = kind.unit === 'day' ? 'weeks' : 'rows'
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}" [defaultValue]="v">
        <table hamur${f}${gridName} data-testid="grid">
          <ng-template hamur${f}${gridName}Content let-grid let-rows="${rowsOf}">
            <caption data-testid="caption">
              {{
                grid.label
              }}
            </caption>
            <tbody hamur${f}GridBody>
              @for (row of rows; track $index) {
                <tr hamur${f}GridRow>
                  @for (entry of row; track $index) {
                    <td
                      hamur${f}Cell
                      [${cellInput}]="entry.${kind.unit === 'day' ? 'date' : kind.unit}"
                    ></td>
                  }
                </tr>
              }
            </tbody>
          </ng-template>
        </table>
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('caption').textContent).toMatch(/\S/)
    expect(cellOf(kind.value.start ?? kind.value)).toHaveAttribute('aria-selected', 'true')
  })

  it('renders the result of a children function in a grid', async () => {
    const gridName = kind.unit === 'day' ? 'Grid' : kind.unit === 'month' ? 'MonthGrid' : 'YearGrid'
    class Fn {
      children = (grid: { label: string }) => `label:${grid.label}`
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Other" today="${kind.today}">
        <table hamur${f}${gridName} [children]="children" data-testid="fn-grid"></table>
      </div>`,
    })(Fn)
    await render(Fn)
    expect(screen.getByTestId('fn-grid').textContent).toMatch(/^label:\S/)
  })

  it('shows the state of a Field, names the group with its label and validates on blur', async () => {
    const validate = vi.fn((_value: unknown) => 'No way')
    class Host {
      v = kind.value
      validate = validate
    }
    Component({
      imports: [kind.imports, Field],
      template: `<div
        hamurFieldRoot
        name="when"
        validationMode="onBlur"
        [validate]="validate"
        data-testid="field"
      >
        <label hamurFieldLabel data-testid="label">When</label>
        <div ${root} today="${kind.today}" [defaultValue]="v" data-testid="root">${body(kind)}</div>
        <p hamurFieldDescription data-testid="description">A date</p>
        <p hamurFieldError match="customError" data-testid="error"></p>
        <button data-testid="after">after</button>
      </div>`,
    })(Host)
    const { user } = await render(Host)
    const el = screen.getByTestId('root')
    const label = screen.getByTestId('label')
    expect(el).toHaveAttribute('aria-labelledby', label.id)
    expect(el).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(hiddenOf(el)[0]).toHaveAttribute(
      'aria-describedby',
      screen.getByTestId('description').id,
    )
    expect(el).not.toHaveAttribute('aria-invalid')
    expect(el).toHaveAttribute('data-filled')
    expect(el).not.toHaveAttribute('data-dirty')
    await user.click(cellOf(kind.first))
    await flush()
    expect(el).toHaveAttribute('data-focused')
    if (kind.range) {
      await user.click(cellOf(kind.second))
      await flush()
    }
    expect(el).toHaveAttribute('data-dirty')
    expect(el).not.toHaveAttribute('data-touched')
    await user.click(screen.getByTestId('after'))
    await flush()
    expect(el).toHaveAttribute('data-touched')
    expect(el).not.toHaveAttribute('data-focused')
    expect(validate).toHaveBeenCalled()
    expect(el).toHaveAttribute('data-invalid')
  })

  it('marks itself disabled from disabled and from its Field, and invalid from its Field', async () => {
    class Host {}
    Component({
      imports: [kind.imports, Field],
      template: `<div ${root} aria-label="Own" today="${kind.today}" disabled data-testid="own">
          ${body(kind)}
        </div>
        <div hamurFieldRoot [invalid]="true">
          <div ${root} aria-label="Field" today="${kind.today}" data-testid="field"></div>
          <p hamurFieldError [match]="true" data-testid="error">Bad</p>
        </div>
        <div hamurFieldRoot disabled>
          <div ${root} aria-label="Off" today="${kind.today}" data-testid="off"></div>
        </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('own')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('own')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
    expect(screen.getByTestId('field')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('off')).toHaveAttribute('aria-disabled', 'true')
    expect(hiddenOf(screen.getByTestId('off'))[0]).toBeDisabled()
  })

  it('ignores presses while disabled, and only navigation while read-only', async () => {
    class Host {
      v = kind.value
      changes: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
          ${root}
          aria-label="Off"
          today="${kind.today}"
          disabled
          (valueChange)="changes.push($event)"
          data-testid="off"
        >
          ${body(kind)}
        </div>
        <div
          ${root}
          aria-label="Fixed"
          today="${kind.today}"
          readOnly
          [defaultValue]="v"
          (valueChange)="changes.push($event)"
          data-testid="fixed"
        >
          <button hamur${f}NextButton data-testid="fixed-next"></button>
          <h2 hamur${f}Heading data-testid="fixed-heading"></h2>
        </div>`,
    })(Host)
    const { component, user } = await render(Host)
    await user.click(cellOf(kind.first))
    await flush()
    expect(component.changes).toHaveLength(0)
    expect(screen.getByTestId('next')).toHaveAttribute('aria-disabled', 'true')
    const before = screen.getByTestId('fixed-heading').textContent
    await user.click(screen.getByTestId('fixed-next'))
    await flush()
    expect(screen.getByTestId('fixed-heading').textContent).not.toBe(before)
    expect(component.changes).toHaveLength(0)
  })

  it('marks limits, disabled and unavailable values on their cells', async () => {
    class Host {
      isBlocked = (value: string) => value === kind.blocked
      isOff = (value: string) => value === kind.next
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [${kind.unavailable}]="isBlocked"
        [${kind.disabledFn}]="isOff"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { user, component } = await render(Host)
    void component
    expect(cellOf(kind.blocked)).toHaveAttribute('data-unavailable')
    expect(cellOf(kind.blocked)).not.toHaveAttribute('data-disabled')
    expect(cellOf(kind.next)).toHaveAttribute('data-disabled')
    expect(cellOf(kind.next)).toHaveAttribute('aria-disabled', 'true')
    expect(cellOf(kind.other.start ?? kind.other)).not.toHaveAttribute('data-unavailable')
    await user.click(cellOf(kind.blocked))
    await flush()
    expect(cellOf(kind.blocked)).not.toHaveAttribute('data-selected')
  })

  it('marks today, the selection and the range with data attributes', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}" [defaultValue]="v">
        ${body(kind)}
      </div>`,
    })(Host)
    await render(Host)
    const today = kind.unit === 'day' ? kind.today : kind.unit === 'month' ? '2026-11' : '2026'
    if (kind.unit === 'day') {
      expect(cellOf(today)).toHaveAttribute('data-today')
      expect(cellOf(today)).toHaveAttribute('aria-current', 'date')
    } else {
      expect(cellOf(today)).toHaveAttribute('data-current')
    }
    if (kind.range) {
      expect(cellOf(kind.value.start)).toHaveAttribute('data-range-start')
      expect(cellOf(kind.value.end)).toHaveAttribute('data-range-end')
      expect(cellOf(kind.value.start)).toHaveAttribute('data-selected')
    } else {
      expect(cellOf(kind.value)).toHaveAttribute('data-selected')
      expect(cellOf(kind.value)).toHaveAttribute('data-value', kind.value)
    }
  })

  it('selects several values with multiple and keeps maxSelected', async () => {
    if (kind.range) return
    class Host {
      v = kind.value
      changes: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        name="v"
        today="${kind.today}"
        multiple
        [maxSelected]="2"
        [defaultValue]="[v]"
        (valueChange)="changes.push($event)"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const el = screen.getByTestId('root')
    expect(el).toHaveAttribute('data-multiple')
    await user.click(cellOf(kind.first))
    await flush()
    expect(new Set(component.changes.at(-1).value)).toEqual(new Set([kind.value, kind.first]))
    expect(entriesOf()).toEqual(new Set([kind.value, kind.first]))
    await user.click(cellOf(kind.next))
    await flush()
    expect(component.changes).toHaveLength(1)
    await user.click(cellOf(kind.first))
    await flush()
    expect(component.changes.at(-1).value).toEqual([kind.value])
    expect(entriesOf()).toEqual(new Set([kind.value]))
  })

  it('reports the focused value through highlightChange and follows a highlighted input', async () => {
    class Host {
      v = kind.value
      highlight = signal<string | null | undefined>(undefined)
      seen: unknown[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [defaultValue]="v"
        [${kind.highlighted}]="highlight()"
        (highlightChange)="seen.push($event)"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    const { component } = await render(Host)
    cellOf(kind.next).focus()
    await flush()
    expect(component.seen).toContain(kind.next)
    ;(document.activeElement as HTMLElement).blur()
    await flush()
    expect(component.seen.at(-1)).toBeNull()
  })

  it('submits the value in a Form', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports, Form, Field],
      template: `<form hamurForm data-testid="form">
        <div hamurFieldRoot name="when">
          <div
            ${root}
            aria-label="Value"
            today="${kind.today}"
            [defaultValue]="v"
            data-testid="root"
          >
            ${body(kind)}
          </div>
        </div>
        <div ${root} aria-label="Plain" name="v" today="${kind.today}" [defaultValue]="v"></div>
      </form>`,
    })(Host)
    await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    const data = Array.from(new FormData(form).entries())
    expect(data).toContainEqual(
      kind.range ? ['when-start', kind.value.start] : ['when', kind.value],
    )
    expect(data.filter(([name]) => name.startsWith('v'))).toEqual(kind.submitted)
  })

  it('restores an uncontrolled value when its form resets', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<form data-testid="form">
        <div ${root} aria-label="Value" name="v" today="${kind.today}" [defaultValue]="v">
          ${body(kind)}
        </div>
      </form>`,
    })(Host)
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    await user.click(cellOf(kind.first))
    if (kind.range) await user.click(cellOf(kind.second))
    await flush()
    expect(Array.from(new FormData(form).entries())).not.toEqual(kind.submitted)
    form.reset()
    await flush()
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    await flush()
    if (kind.unit !== 'day') {
      expect(Array.from(new FormData(form).entries())).toEqual(kind.submitted)
    }
  })

  it('throws outside its Root and keeps the messages', async () => {
    class Outside {}
    Component({
      imports: [kind.imports],
      template: `<button hamur${f}PrevButton></button>`,
    })(Outside)
    await expect(render(Outside)).rejects.toThrow(/CalendarRootContext is missing/)
    const cellInput =
      kind.unit === 'day' ? '[date]="v"' : kind.unit === 'month' ? '[month]="v"' : '[year]="v"'
    class NoGrid {
      v = kind.range ? kind.value.start : kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value">
        <table>
          <tr>
            <td hamur${f}Cell ${cellInput}></td>
          </tr>
        </table>
      </div>`,
    })(NoGrid)
    await expect(render(NoGrid)).rejects.toThrow(/CalendarGridContext is missing/)
  })

  it('warns when a month or year Root is controlled without a change handler', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" [value]="v"></div>`,
    })(Host)
    await render(Host)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    const warned = warn.mock.calls.filter((args: unknown[]) =>
      /onValueChange/.test(String(args[0])),
    )
    expect(warned.length > 0).toBe(kind.unit !== 'day')
  })

  it('warns when it changes from controlled to uncontrolled', async () => {
    if (kind.name === 'RangeCalendar') return
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    class Host {
      value = signal<any>(kind.value)
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      ></div>`,
    })(Host)
    const { component } = await render(Host)
    component.value.set(undefined)
    await flush()
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(
      error.mock.calls.some((args: unknown[]) =>
        /changing the controlled value state of .* to be uncontrolled/.test(String(args[0])),
      ),
    ).toBe(true)
    error.mockRestore()
  })

  it('warns without an accessible name, and not with one', async () => {
    class Unnamed {}
    Component({
      imports: [kind.imports],
      template: `<div ${root}></div>`,
    })(Unnamed)
    await render(Unnamed)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(warn.mock.calls.some((args: unknown[]) => /name/i.test(String(args[0])))).toBe(true)
    warn.mockClear()
    reset()
    class Named {}
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Named"></div>`,
    })(Named)
    await render(Named)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(warn.mock.calls.some((args: unknown[]) => /name/i.test(String(args[0])))).toBe(false)
  })

  it('warns about a Cell that takes no value or one of the wrong unit and renders a plain cell', async () => {
    const gridName = kind.unit === 'day' ? 'Grid' : kind.unit === 'month' ? 'MonthGrid' : 'YearGrid'
    const wrong = kind.unit === 'day' ? '[month]="m"' : '[date]="d"'
    class Host {
      m = '2026-11'
      d = '2026-11-10'
    }
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}">
        <table hamur${f}${gridName}>
          <tbody>
            <tr>
              <td hamur${f}Cell data-testid="none"></td>
              <td hamur${f}Cell ${wrong} data-testid="wrong"></td>
            </tr>
          </tbody>
        </table>
      </div>`,
    })(Host)
    await render(Host)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    const messages = warn.mock.calls.map((args: unknown[]) => String(args[0]))
    expect(messages.some((text) => /takes exactly one of/.test(text))).toBe(true)
    expect(messages.some((text) => /is inside a/.test(text))).toBe(true)
    expect(screen.getByTestId('none')).not.toHaveAttribute('tabindex')
    expect(screen.getByTestId('wrong')).not.toHaveAttribute('tabindex')
  })

  it('renders nothing for a month grid and a view trigger of a year calendar, and warns', async () => {
    if (kind.unit !== 'year') return
    class Host {}
    Component({
      imports: [kind.imports, Calendar],
      template: `<div ${root} aria-label="Value" today="${kind.today}">
        <button hamurCalendarViewTrigger data-testid="view"></button>
        <table hamurCalendarMonthGrid data-testid="month-grid"></table>
        ${body(kind)}
      </div>`,
    })(Host)
    await render(Host)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(screen.queryByTestId('view')).toBeNull()
    expect(screen.queryByTestId('month-grid')).toBeNull()
    const messages = warn.mock.calls.map((args: unknown[]) => String(args[0]))
    expect(messages.some((text) => /ViewTrigger is inside a/.test(text))).toBe(true)
    expect(messages.some((text) => /MonthGrid is inside a/.test(text))).toBe(true)
  })

  it('takes the locale and the first day of the week', async () => {
    if (kind.unit !== 'day') return
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        locale="de-DE"
        [firstDayOfWeek]="1"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    await render(Host)
    const headers = screen.getAllByRole('columnheader')
    expect(headers[0].textContent).toBe('Mo')
    expect(headers[0]).toHaveAttribute('aria-label', 'Montag')
    expect(screen.getByTestId('heading').textContent).toBe('November 2026')
  })

  it('shows several months with an offset per heading and grid', async () => {
    if (kind.unit !== 'day') return
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [visibleMonths]="2"
        data-testid="root"
      >
        <h2 hamur${f}Heading [offset]="0" data-testid="h0"></h2>
        <h2 hamur${f}Heading [offset]="1" data-testid="h1"></h2>
        <table hamur${f}Grid [offset]="0" #g0="hamurCalendarGrid" data-testid="g0">
          <tbody hamur${f}GridBody>
            @for (week of g0.weeks(); track $index) {
              <tr hamur${f}GridRow>
                @for (day of week; track day.date) {
                  <td hamur${f}Cell [date]="day.date"><span hamur${f}Day></span></td>
                }
              </tr>
            }
          </tbody>
        </table>
        <table hamur${f}Grid [offset]="1" #g1="hamurCalendarGrid" data-testid="g1">
          <tbody hamur${f}GridBody>
            @for (week of g1.weeks(); track $index) {
              <tr hamur${f}GridRow>
                @for (day of week; track day.date) {
                  <td hamur${f}Cell [date]="day.date"><span hamur${f}Day></span></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('h0').textContent).toBe('November 2026')
    expect(screen.getByTestId('h1').textContent).toBe('December 2026')
    expect(screen.getByTestId('h0')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByTestId('h1')).not.toHaveAttribute('aria-live')
    expect(screen.getByTestId('g0')).toHaveAttribute('aria-labelledby', screen.getByTestId('h0').id)
    expect(screen.getByTestId('g1')).toHaveAttribute('aria-labelledby', screen.getByTestId('h1').id)
    expect(screen.getByTestId('h0').id).not.toBe(screen.getByTestId('h1').id)
    expect(document.querySelectorAll('td[data-value="2026-12-15"]')).toHaveLength(1)
    expect(document.querySelectorAll('td[data-value="2026-11-15"]')).toHaveLength(1)
  })

  it('names the Previous and Next buttons with the labels input', async () => {
    class Host {
      labels =
        kind.unit === 'day'
          ? { previousMonth: 'Back', nextMonth: 'Forth' }
          : kind.unit === 'month'
            ? { previousYear: 'Back', nextYear: 'Forth' }
            : { previousYears: 'Back', nextYears: 'Forth' }
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${root}
        aria-label="Value"
        today="${kind.today}"
        [labels]="labels"
        data-testid="root"
      >
        ${body(kind)}
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('prev')).toHaveAttribute('aria-label', 'Back')
    expect(screen.getByTestId('next')).toHaveAttribute('aria-label', 'Forth')
  })

  it('removes a grid that is not the view shown', async () => {
    if (kind.unit !== 'day') return
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${root} aria-label="Value" today="${kind.today}" defaultView="month">
        ${body(kind)}
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.queryByTestId('grid')).toBeNull()
    expect(screen.getByTestId('month-grid')).toBeInTheDocument()
  })
})
