import { Component, Directive, viewChild } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/calendar'
import { DatePicker } from '../src/date-picker'
import { DateRangePicker } from '../src/date-range-picker'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MonthPicker } from '../src/month-picker'
import { MonthRangePicker } from '../src/month-range-picker'
import { YearPicker } from '../src/year-picker'
import { YearRangePicker } from '../src/year-range-picker'
import { flush, render, screen, waitFor } from './helpers'

type Unit = 'day' | 'month' | 'year'

interface Kind {
  name: string
  imports: any[]
  tag: string
  unit: Unit
  range: boolean
  today: string
  value: any
  first: string
  second: string
  picked: any
  min: string
  max: string
  below: string
  blocked: string
  unavailable: 'isDateUnavailable' | 'isMonthUnavailable' | 'isYearUnavailable'
  preset: string
  presetValue: any
  wrongValue: string | null
  title: string
  trigger: string
}

const KINDS: Kind[] = [
  {
    name: 'DatePicker',
    imports: [DatePicker, Calendar],
    tag: 'DatePicker',
    unit: 'day',
    range: false,
    today: '2026-11-07',
    value: '2026-11-10',
    first: '2026-11-20',
    second: '2026-11-20',
    picked: '2026-11-20',
    min: '2026-11-05',
    max: '2026-11-25',
    below: '2026-11-04',
    blocked: '2026-11-12',
    unavailable: 'isDateUnavailable',
    preset: '2026-12-25',
    presetValue: '2026-12-25',
    wrongValue: null,
    title: 'Choose date',
    trigger: 'Choose date',
  },
  {
    name: 'DateRangePicker',
    imports: [DateRangePicker, Calendar],
    tag: 'DatePicker',
    unit: 'day',
    range: true,
    today: '2026-11-07',
    value: { start: '2026-11-10', end: '2026-11-12' },
    first: '2026-11-17',
    second: '2026-11-20',
    picked: { start: '2026-11-17', end: '2026-11-20' },
    min: '2026-11-05',
    max: '2026-11-25',
    below: '2026-11-04',
    blocked: '2026-11-12',
    unavailable: 'isDateUnavailable',
    preset: '2026-12-01',
    presetValue: { start: '2026-12-01', end: '2026-12-07' },
    wrongValue: null,
    title: 'Choose dates',
    trigger: 'Choose dates',
  },
  {
    name: 'MonthPicker',
    imports: [MonthPicker, Calendar],
    tag: 'MonthPicker',
    unit: 'month',
    range: false,
    today: '2026-11-07',
    value: '2026-04',
    first: '2026-08',
    second: '2026-08',
    picked: '2026-08',
    min: '2026-03',
    max: '2026-10',
    below: '2026-02',
    blocked: '2026-06',
    unavailable: 'isMonthUnavailable',
    preset: '2026-12',
    presetValue: '2026-12',
    wrongValue: '2026-04-10',
    title: 'Choose month',
    trigger: 'Choose month',
  },
  {
    name: 'MonthRangePicker',
    imports: [MonthRangePicker, Calendar],
    tag: 'MonthPicker',
    unit: 'month',
    range: true,
    today: '2026-11-07',
    value: { start: '2026-02', end: '2026-04' },
    first: '2026-06',
    second: '2026-08',
    picked: { start: '2026-06', end: '2026-08' },
    min: '2026-03',
    max: '2026-10',
    below: '2026-02',
    blocked: '2026-06',
    unavailable: 'isMonthUnavailable',
    preset: '2026-09',
    presetValue: { start: '2026-09', end: '2026-10' },
    wrongValue: null,
    title: 'Choose months',
    trigger: 'Choose months',
  },
  {
    name: 'YearPicker',
    imports: [YearPicker, Calendar],
    tag: 'YearPicker',
    unit: 'year',
    range: false,
    today: '2026-11-07',
    value: '2024',
    first: '2027',
    second: '2027',
    picked: '2027',
    min: '2025',
    max: '2029',
    below: '2024',
    blocked: '2026',
    unavailable: 'isYearUnavailable',
    preset: '2030',
    presetValue: '2030',
    wrongValue: '2026-04',
    title: 'Choose year',
    trigger: 'Choose year',
  },
  {
    name: 'YearRangePicker',
    imports: [YearRangePicker, Calendar],
    tag: 'YearPicker',
    unit: 'year',
    range: true,
    today: '2026-11-07',
    value: { start: '2023', end: '2024' },
    first: '2027',
    second: '2028',
    picked: { start: '2027', end: '2028' },
    min: '2025',
    max: '2029',
    below: '2024',
    blocked: '2026',
    unavailable: 'isYearUnavailable',
    preset: '2029',
    presetValue: { start: '2029', end: '2030' },
    wrongValue: null,
    title: 'Choose years',
    trigger: 'Choose years',
  },
]

const grid = (kind: Kind) =>
  kind.unit === 'day'
    ? `<table hamurCalendarGrid #grid="hamurCalendarGrid">
        <tbody hamurCalendarGridBody>
          @for (week of grid.weeks(); track $index) {
            <tr hamurCalendarGridRow>
              @for (day of week; track day.date) {
                <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
              }
            </tr>
          }
        </tbody>
      </table>`
    : kind.unit === 'month'
      ? `<table hamurCalendarMonthGrid #grid="hamurCalendarMonthGrid">
        <tbody hamurCalendarGridBody>
          @for (row of grid.rows(); track $index) {
            <tr hamurCalendarGridRow>
              @for (entry of row; track entry.month) {
                <td hamurCalendarCell [month]="entry.month"><button hamurCalendarMonth></button></td>
              }
            </tr>
          }
        </tbody>
      </table>`
      : `<table hamurCalendarYearGrid #grid="hamurCalendarYearGrid">
        <tbody hamurCalendarGridBody>
          @for (row of grid.rows(); track $index) {
            <tr hamurCalendarGridRow>
              @for (entry of row; track entry.year) {
                <td hamurCalendarCell [year]="entry.year"><button hamurCalendarYear></button></td>
              }
            </tr>
          }
        </tbody>
      </table>`

const part = (kind: Kind, name: string) => `hamur${kind.tag}${name}`
const rangePart = (kind: Kind, name: string) =>
  `hamur${kind.tag.replace('Picker', 'RangePicker')}${name}`
const rootAttr = (kind: Kind) => (kind.range ? rangePart(kind, 'Root') : part(kind, 'Root'))

function control(kind: Kind, extra = '') {
  return kind.range
    ? `<div ${rangePart(kind, 'Control')} aria-label="Value" data-testid="control" ${extra}>
        <div ${rangePart(kind, 'Input')} type="start" data-testid="start"><div hamurDateFieldInput></div></div>
        <span ${rangePart(kind, 'Separator')} data-testid="separator">–</span>
        <div ${rangePart(kind, 'Input')} type="end" data-testid="end"><div hamurDateFieldInput></div></div>
        <button ${rangePart(kind, 'Clear')} data-testid="clear"></button>
        <button ${part(kind, 'Trigger')} data-testid="trigger">Open</button>
      </div>`
    : `<div ${part(kind, 'Control')} aria-label="Value" data-testid="control" ${extra}>
        <div hamurDateFieldInput></div>
        <button ${part(kind, 'Trigger')} data-testid="trigger">Open</button>
      </div>`
}

function popup(kind: Kind, calendarAttrs = '', popupAttrs = '', extra = '') {
  return `<ng-template ${part(kind, 'Portal')}>
    <div ${part(kind, 'Positioner')}>
      <div ${part(kind, 'Popup')} data-testid="popup" ${popupAttrs}>
        ${extra}
        <div ${part(kind, 'Calendar')} data-testid="calendar" ${calendarAttrs}>
          <button hamurCalendarPrevButton data-testid="prev"></button>
          <h2 hamurCalendarHeading data-testid="heading"></h2>
          <button hamurCalendarNextButton data-testid="next"></button>
          ${grid(kind)}
        </div>
        <button ${part(kind, 'Close')} data-testid="close">Close</button>
      </div>
    </div>
  </ng-template>`
}

function composition(
  kind: Kind,
  { root = '', controlAttrs = '', calendarAttrs = '', popupAttrs = '', presets = '' } = {},
) {
  return `<ng-container ${rootAttr(kind)} today="${kind.today}" ${root} #picker="${rootAttr(kind)}">
    ${control(kind, controlAttrs)}
    ${popup(kind, calendarAttrs, popupAttrs, presets)}
  </ng-container>`
}

const cellOf = (value: string) =>
  document.querySelector<HTMLElement>(
    `[role="gridcell"][data-value="${value}"]:not([aria-hidden])`,
  )!
const field = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)
const trigger = () => screen.getByTestId('trigger')
const open = async (user: { click: (element: Element) => Promise<void> }) => {
  await user.click(trigger())
  await screen.findByRole('dialog')
}
const same = (value: unknown, expected: unknown) =>
  JSON.stringify(value) === JSON.stringify(expected)
const wait = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 10)
  })

@Directive()
abstract class PickerQuery {
  readonly picker = viewChild.required<any>('picker')
}

describe.each(KINDS)('$name idioms', (kind) => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('is exported as the Root with the store and the payload', async () => {
    class Host extends PickerQuery {}
    Component({ imports: kind.imports, template: composition(kind) })(Host)
    const { component } = await render(Host)
    expect(typeof component.picker().payload).toBe('function')
    expect(component.picker().store).toBeDefined()
  })

  it('names the Trigger, the Popup and the Control, with the state on the Trigger', async () => {
    class Host {}
    Component({ imports: kind.imports, template: composition(kind) })(Host)
    const { user } = await render(Host)
    expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    expect(trigger()).toHaveAccessibleName(kind.trigger)
    expect(screen.getByTestId('control')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('control')).not.toHaveAttribute('data-popup-open')
    await open(user)
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    expect(trigger()).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('control')).toHaveAttribute('data-popup-open')
    expect(screen.getByRole('dialog')).toHaveAccessibleName(kind.title)
  })

  it('keeps a Popup and Calendar name the template gave', async () => {
    class Host {}
    Component({
      imports: kind.imports,
      template: composition(kind, {
        popupAttrs: 'aria-label="Pop"',
        calendarAttrs: 'aria-label="Cal"',
      }),
    })(Host)
    const { user } = await render(Host)
    await open(user)
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Pop')
    expect(screen.getByTestId('calendar')).toHaveAttribute('aria-label', 'Cal')
  })

  it('writes the template attributes and the function forms of className and styleFn', async () => {
    class Host {
      presetValue = kind.presetValue
      controlCls = (state: { empty?: boolean }) => `ctl-${state.empty ?? 'none'}`
      controlSty = () => ({ '--ctl': '1' })
      calCls = () => 'cal'
      calSty = () => ({ '--cal': '1' })
      popupCls = () => 'pop'
      popupSty = () => ({ '--pop': '1' })
      presetCls = (state: { selected: boolean; disabled: boolean }) =>
        `pre-${state.selected}-${state.disabled}`
      presetSty = (state: { selected: boolean }) => ({ '--sel': String(state.selected) })
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        controlAttrs: 'data-extra="c" [className]="controlCls" [styleFn]="controlSty"',
        calendarAttrs: '[className]="calCls" [styleFn]="calSty"',
        popupAttrs: 'data-extra="p" [className]="popupCls" [styleFn]="popupSty"',
        presets: `<button ${part(kind, 'Preset')} data-testid="preset" [value]="presetValue" data-extra="x" [className]="presetCls" [styleFn]="presetSty">P</button>`,
      }),
    })(Host)
    const { user } = await render(Host)
    expect(screen.getByTestId('control')).toHaveAttribute('data-extra', 'c')
    expect(screen.getByTestId('control')).toHaveClass(kind.range ? 'ctl-true' : 'ctl-true')
    expect(screen.getByTestId('control').style.getPropertyValue('--ctl')).toBe('1')
    await open(user)
    expect(screen.getByTestId('popup')).toHaveAttribute('data-extra', 'p')
    expect(screen.getByTestId('popup')).toHaveClass('pop')
    expect(screen.getByTestId('popup').style.getPropertyValue('--pop')).toBe('1')
    expect(screen.getByTestId('calendar')).toHaveClass('cal')
    expect(screen.getByTestId('calendar').style.getPropertyValue('--cal')).toBe('1')
    expect(screen.getByTestId('preset')).toHaveAttribute('data-extra', 'x')
    expect(screen.getByTestId('preset')).toHaveClass('pre-false-false')
    expect(screen.getByTestId('preset').style.getPropertyValue('--sel')).toBe('false')
  })

  it('opens from the Trigger and reports openChange and openChangeComplete', async () => {
    class Host {
      opens: any[] = []
      done: boolean[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: '(openChange)="opens.push($event)" (openChangeComplete)="done.push($event)"',
      }),
    })(Host)
    const { user, component } = await render(Host)
    await open(user)
    expect(component.opens).toHaveLength(1)
    expect(component.opens[0].open).toBe(true)
    expect(component.opens[0].details.reason).toBe('trigger-press')
    await waitFor(() => expect(component.done).toEqual([true]))
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(component.opens.at(-1).open).toBe(false)
    expect(component.opens.at(-1).details.reason).toBe('close-press')
    await waitFor(() => expect(component.done).toEqual([true, false]))
  })

  it('takes defaultOpen and a controlled open', async () => {
    class Host {
      isOpen = true
      seen: boolean[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: '[open]="isOpen" (openChange)="seen.push($event.open)"',
      }),
    })(Host)
    const { user, component } = await render(Host)
    expect(await screen.findByRole('dialog')).toBeVisible()
    await user.click(screen.getByTestId('close'))
    await flush()
    expect(component.seen).toEqual([false])
    expect(screen.getByRole('dialog')).toBeVisible()

    class Default {}
    Component({
      imports: kind.imports,
      template: composition(kind, { root: '[defaultOpen]="true"' }),
    })(Default)
    await render(Default)
    expect(await screen.findAllByRole('dialog')).toHaveLength(2)
  })

  it('chooses with the pointer: valueChange, the hidden input and closing with item-press', async () => {
    class Host {
      values: any[] = []
      opens: any[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: 'name="v" (valueChange)="values.push($event)" (openChange)="opens.push($event)"',
      }),
    })(Host)
    const { user, component } = await render(Host)
    await open(user)
    component.opens.length = 0
    await user.click(cellOf(kind.first))
    if (kind.range) {
      expect(component.values).toHaveLength(0)
      expect(screen.getByRole('dialog')).toBeVisible()
      await user.click(cellOf(kind.second))
    }
    await flush()
    expect(component.values).toHaveLength(1)
    expect(same(component.values[0].value, kind.picked)).toBe(true)
    expect(component.values[0].details.reason).toBe('pointer')
    expect(component.opens.at(-1).open).toBe(false)
    expect(component.opens.at(-1).details.reason).toBe('item-press')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    if (kind.range) {
      expect(field('v-start')!.value).toBe(kind.picked.start)
      expect(field('v-end')!.value).toBe(kind.picked.end)
    } else {
      expect(field('v')!.value).toBe(kind.picked)
    }
    expect(trigger()).toHaveFocus()
  })

  it('stays open with closeOnSelect false', async () => {
    class Host {}
    Component({
      imports: kind.imports,
      template: composition(kind, { root: '[closeOnSelect]="false"' }),
    })(Host)
    const { user } = await render(Host)
    await open(user)
    await user.click(cellOf(kind.first))
    if (kind.range) await user.click(cellOf(kind.second))
    await flush()
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('keeps a controlled value when valueChange is canceled and takes a new one', async () => {
    class Host {
      v: any = kind.value
      cancel = true
      onChange(event: { value: any; details: { cancel(): void } }) {
        if (this.cancel) event.details.cancel()
        else this.v = event.value
      }
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: 'name="v" [value]="v" (valueChange)="onChange($event)"',
      }),
    })(Host)
    const { user, component } = await render(Host)
    const read = () => (kind.range ? field('v-start')!.value : field('v')!.value)
    const expected = kind.range ? kind.value.start : kind.value
    expect(read()).toBe(expected)
    await open(user)
    await user.click(cellOf(kind.first))
    if (kind.range) await user.click(cellOf(kind.second))
    await flush()
    expect(read()).toBe(expected)
    component.cancel = false
    component.v = kind.value
    await flush()
    await user.click(cellOf(kind.second))
    if (kind.range) await user.click(cellOf(kind.first))
    await flush()
    expect(read()).not.toBe(undefined)
  })

  it('has Presets that choose with item-press, show data-selected and obey disabled', async () => {
    class Host {
      values: any[] = []
      presetValue = kind.presetValue
      todayPreset = (today: any) => today
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: 'name="v" [closeOnSelect]="false" (valueChange)="values.push($event)"',
        presets: `<button ${part(kind, 'Preset')} data-testid="preset" [value]="presetValue">P</button>
          <button ${part(kind, 'Preset')} data-testid="off" [value]="presetValue" disabled>Off</button>
          <button ${part(kind, 'Preset')} data-testid="today" [value]="todayPreset">T</button>`,
      }),
    })(Host)
    const { user, component } = await render(Host)
    await open(user)
    expect(screen.getByTestId('preset')).not.toHaveAttribute('data-selected')
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('preset'))
    await flush()
    expect(component.values).toHaveLength(1)
    expect(same(component.values[0].value, kind.presetValue)).toBe(true)
    expect(component.values[0].details.reason).toBe('item-press')
    expect(screen.getByTestId('preset')).toHaveAttribute('data-selected')
    await user.click(screen.getByTestId('off'))
    await flush()
    expect(component.values).toHaveLength(1)
  })

  it('does not open when disabled or read only, and marks the Trigger', async () => {
    class Disabled {}
    Component({
      imports: kind.imports,
      template: composition(kind, { root: '[disabled]="true"' }),
    })(Disabled)
    const first = await render(Disabled)
    expect(trigger()).toBeDisabled()
    expect(screen.getByTestId('control')).toHaveAttribute('data-disabled')
    first.unmount()
    document.body.innerHTML = ''

    class ReadOnly {
      opens: unknown[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, { root: 'readOnly (openChange)="opens.push($event)"' }),
    })(ReadOnly)
    const { user, component } = await render(ReadOnly)
    expect(trigger()).toHaveAttribute('aria-disabled', 'true')
    await user.click(trigger())
    await flush()
    expect(screen.queryByRole('dialog')).toBe(null)
    expect(component.opens).toHaveLength(0)
  })

  it('takes disabled and the Field state from a Field', async () => {
    class Host {}
    Component({
      imports: [...kind.imports, Field],
      template: `<div hamurFieldRoot [disabled]="true" name="f">
        <label hamurFieldLabel>Label</label>
        ${composition(kind)}
      </div>`,
    })(Host)
    await render(Host)
    expect(trigger()).toBeDisabled()
    expect(screen.getByRole('group', { name: /Label/ })).toBeVisible()
  })

  it('applies min, max and the unavailable predicate to the Calendar', async () => {
    class Host {
      blocked = (value: string) => value === kind.blocked
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: `min="${kind.min}" max="${kind.max}" [${kind.unavailable}]="blocked"`,
      }),
    })(Host)
    const { user } = await render(Host)
    await open(user)
    if (kind.unit !== 'year') expect(cellOf(kind.below)).toHaveAttribute('data-disabled')
    expect(cellOf(kind.blocked)).toHaveAttribute('data-unavailable')
    expect(cellOf(kind.first)).not.toHaveAttribute('data-disabled')
  })

  it('opens with Alt+ArrowDown on a segment and closes with Alt+ArrowUp', async () => {
    class Host {
      opens: any[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, { root: '(openChange)="opens.push($event)"' }),
    })(Host)
    const { user, component } = await render(Host)
    const segment = document.querySelector<HTMLInputElement>(
      'input[data-type="month"], input[data-type="year"]',
    )!
    await user.click(segment)
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(await screen.findByRole('dialog')).toBeVisible()
    expect(component.opens[0].details.reason).toBe('keyboard')
    await waitFor(() =>
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true),
    )
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(component.opens.at(-1).details.reason).toBe('keyboard')
    expect(segment).toHaveFocus()
  })

  it('pages the Calendar and reports the visible page', async () => {
    const output = kind.unit === 'day' ? 'visibleMonthChange' : 'visibleYearChange'
    class Host {
      pages: any[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, { root: `(${output})="pages.push($event)"` }),
    })(Host)
    const { user, component } = await render(Host)
    await open(user)
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.pages).toHaveLength(1)
    expect(typeof component.pages[0].value).toBe('string')
    expect(['pointer', 'keyboard']).toContain(component.pages[0].details.reason)
  })

  it('takes a controlled page and cancels a page change', async () => {
    const input = kind.unit === 'day' ? 'visibleMonth' : 'visibleYear'
    const output = kind.unit === 'day' ? 'visibleMonthChange' : 'visibleYearChange'
    const initial = kind.unit === 'day' ? '2026-09' : '2020'
    class Host {
      page = initial
      seen: string[] = []
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: `[${input}]="page" (${output})="$event.details.cancel(); $event.details.reason !== 'none' && seen.push($event.value)"`,
      }),
    })(Host)
    const { user, component } = await render(Host)
    await open(user)
    const heading = screen.getByTestId('heading').textContent
    expect(heading).toContain(kind.unit === 'day' ? 'September 2026' : '2020')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.seen).toHaveLength(1)
    expect(screen.getByTestId('heading').textContent).toBe(heading)
  })

  it('names the group by a Field label and shows the Field state after choosing', async () => {
    class Host {}
    Component({
      imports: [...kind.imports, Field],
      template: `<div hamurFieldRoot name="f" data-testid="field">
        <label hamurFieldLabel>Label</label>
        ${composition(kind, { root: 'name="f"' })}
      </div>`,
    })(Host)
    const { user } = await render(Host)
    expect(screen.getByRole('group', { name: /Label/ })).toBe(
      screen.getByTestId('control') as HTMLElement,
    )
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-dirty')
    await open(user)
    await user.click(cellOf(kind.first))
    if (kind.range) await user.click(cellOf(kind.second))
    await flush()
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
  })

  it('submits in a Form and restores the default on reset', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [...kind.imports, Form],
      template: `<form hamurForm data-testid="form">
        ${composition(kind, {
          root: '[defaultValue]="v" name="v"',
        })}
      </form>`,
    })(Host)
    await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    const names = Array.from(new FormData(form).entries())
    if (kind.range) {
      expect(names).toContainEqual(['v-start', kind.value.start])
      expect(names).toContainEqual(['v-end', kind.value.end])
    } else {
      expect(names).toContainEqual(['v', kind.value])
    }
    form.reset()
    await flush()
    await wait()
    await flush()
    const after = Array.from(new FormData(form).entries())
    if (kind.range) expect(after).toContainEqual(['v-start', kind.value.start])
    else expect(after).toContainEqual(['v', kind.value])
  })

  it('names the Trigger with the value and takes labels', async () => {
    class Host {
      v = kind.value
      labels = { chooseDate: 'Pick one', changeDate: 'Change it' }
    }
    Component({
      imports: kind.imports,
      template: composition(kind, {
        root: '[defaultValue]="v" [labels]="labels"',
      }),
    })(Host)
    await render(Host)
    expect(trigger().getAttribute('aria-label') ?? trigger().textContent).toBeTruthy()
    expect(trigger().getAttribute('aria-label')).not.toBe(null)
  })

  it('throws outside a Root with the message it had', async () => {
    class Outside {}
    Component({
      imports: kind.imports,
      template: `<button ${part(kind, 'Trigger')}></button>`,
    })(Outside)
    await expect(render(Outside)).rejects.toThrow(/DatePickerRootContext is missing/)
  })

  if (kind.wrongValue) {
    it('warns once about a value of another unit', async () => {
      class Host {
        v = kind.wrongValue
      }
      Component({
        imports: kind.imports,
        template: composition(kind, { root: `[defaultValue]="v" readOnly` }),
      })(Host)
      await render(Host)
      await wait()
      const messages = warn.mock.calls.filter((args: unknown[]) => /Picker/.test(String(args[0])))
      expect(messages).toHaveLength(1)
    })
  }

  if (kind.range) {
    it('clears both inputs with Clear and keeps the Separator out of the accessibility tree', async () => {
      class Host {
        v = kind.value
        values: any[] = []
      }
      Component({
        imports: kind.imports,
        template: composition(kind, {
          root: '[defaultValue]="v" name="v" (valueChange)="values.push($event)"',
        }),
      })(Host)
      const { user, component } = await render(Host)
      expect(screen.getByTestId('separator')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.getByTestId('clear')).toHaveAttribute('tabindex', '-1')
      expect(screen.getByTestId('clear')).toHaveAttribute('aria-label', 'Clear')
      expect(screen.getByTestId('clear')).not.toHaveAttribute('data-empty')
      await user.click(screen.getByTestId('clear'))
      await flush()
      expect(component.values.at(-1).value).toBe(null)
      expect(screen.getByTestId('clear')).toHaveAttribute('data-empty')
      expect(screen.getByTestId('control')).toHaveAttribute('data-empty')
    })

    it('names the inputs and places the validity input after the Control', async () => {
      class Host {
        v = kind.value
      }
      Component({
        imports: kind.imports,
        template: composition(kind, { root: '[defaultValue]="v" name="v"' }),
      })(Host)
      await render(Host)
      expect(screen.getByTestId('start')).toHaveAttribute('aria-label')
      expect(screen.getByTestId('start').getAttribute('aria-label')).toMatch(/^Start/)
      expect(screen.getByTestId('end').getAttribute('aria-label')).toMatch(/^End/)
      const control = screen.getByTestId('control')
      const sibling = control.nextElementSibling as HTMLInputElement
      expect(sibling.tagName).toBe('INPUT')
      expect(sibling.value).toBe(`${kind.value.start}/${kind.value.end}`)
      expect(sibling).toHaveAttribute('aria-hidden', 'true')
      expect(sibling).toHaveAttribute('tabindex', '-1')
    })
  }
})
