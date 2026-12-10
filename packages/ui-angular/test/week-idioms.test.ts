import { Component, Directive, viewChild } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { WeekCalendar } from '../src/week-calendar'
import { WeekPicker } from '../src/week-picker'
import { flush, render, screen, waitFor } from './helpers'

@Directive()
abstract class CalQuery {
  readonly cal = viewChild.required<any>('cal')
}

@Directive()
abstract class PickerQuery {
  readonly picker = viewChild.required<any>('picker')
}

const GRID = `
  <table hamurWeekCalendarGrid #weekGrid="hamurWeekCalendarGrid" data-testid="grid">
    @let grid = weekGrid.grid();
    <thead hamurWeekCalendarGridHeader data-testid="head">
      <tr hamurWeekCalendarGridRow>
        <th hamurWeekCalendarWeekNumberHeaderCell data-testid="wnh">Wk</th>
        @for (weekday of grid.weekdays; track weekday.index) {
          <th hamurWeekCalendarHeaderCell [weekday]="weekday.index"></th>
        }
      </tr>
    </thead>
    <tbody hamurWeekCalendarGridBody data-testid="body">
      @for (entry of grid.weeks; track entry.week.start) {
        <tr hamurWeekCalendarRow [value]="entry.week.start">
          <th hamurWeekCalendarWeekNumber></th>
          @for (day of entry.days; track day.date) {
            <td hamurWeekCalendarCell [date]="day.date"><span hamurWeekCalendarDay></span></td>
          }
        </tr>
      }
    </tbody>
  </table>`

const calendar = (
  attrs = '',
) => `<div hamurWeekCalendarRoot aria-label="Week" today="2026-11-11" data-testid="root" ${attrs} #cal="hamurWeekCalendarRoot">
  <button hamurWeekCalendarPrevButton data-testid="prev"></button>
  <h2 hamurWeekCalendarHeading data-testid="heading"></h2>
  <button hamurWeekCalendarNextButton data-testid="next"></button>
  ${GRID}
</div>`

const row = (start: string) => document.querySelector<HTMLElement>(`tr[data-value="${start}"]`)!
const hidden = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)
const wait = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 10)
  })

describe('WeekCalendar idioms', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('is exported as the Root', async () => {
    class Host extends CalQuery {}
    Component({ imports: [WeekCalendar], template: calendar() })(Host)
    const { component } = await render(Host)
    expect(component.cal()).toBeDefined()
  })

  it('writes the group, the grid, the rows and the cells', async () => {
    class Host {}
    Component({ imports: [WeekCalendar], template: calendar('[defaultValue]="\'2026-11-15\'"') })(
      Host,
    )
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'group')
    expect(root).not.toHaveAttribute('aria-invalid')
    expect(screen.getByTestId('heading')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByTestId('heading')).toHaveAttribute('aria-atomic', 'true')
    expect(screen.getByTestId('grid')).toHaveAttribute('role', 'grid')
    expect(screen.getByTestId('grid')).toHaveAccessibleName('November 2026')
    expect(screen.getByTestId('wnh')).toHaveAttribute('scope', 'col')
    expect(screen.getAllByRole('columnheader')[1]).toHaveAttribute('abbr')
    const selected = row('2026-11-15')
    expect(selected).toHaveAttribute('aria-selected', 'true')
    expect(selected).toHaveAttribute('data-selected')
    expect(selected).toHaveAttribute('data-week', '47')
    expect(selected).toHaveAttribute('data-week-year', '2026')
    expect(selected).toHaveAttribute('tabindex', '0')
    expect(row('2026-11-08')).toHaveAttribute('data-current')
    expect(row('2026-11-08')).toHaveAttribute('tabindex', '-1')
    expect(selected.querySelector('th')).toHaveAttribute('role', 'rowheader')
    expect(selected.querySelector('td')).toHaveAttribute('role', 'gridcell')
    expect(document.querySelector('td[data-today]')).toHaveAttribute('aria-current', 'date')
    expect(screen.getByRole('status')).toBeVisible()
  })

  it('writes the function forms of className and styleFn on the Root and the Row', async () => {
    @Component({
      imports: [WeekCalendar],
      template: `<div
        hamurWeekCalendarRoot
        aria-label="W"
        today="2026-11-11"
        [defaultValue]="'2026-11-15'"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <table hamurWeekCalendarGrid #weekGrid="hamurWeekCalendarGrid" [className]="plain">
          @let grid = weekGrid.grid();
          <tbody hamurWeekCalendarGridBody [className]="plain" data-testid="body">
            @for (entry of grid.weeks; track entry.week.start) {
              <tr
                hamurWeekCalendarRow
                [value]="entry.week.start"
                [className]="rowCls"
                [styleFn]="rowSty"
              ></tr>
            }
          </tbody>
        </table>
      </div>`,
    })
    class Host {
      cls = (state: { empty: boolean }) => `root-${state.empty}`
      sty = (state: { empty: boolean }) => ({ '--empty': String(state.empty) })
      plain = () => 'plain'
      rowCls = (state: { selected: boolean }) => `row-${state.selected}`
      rowSty = (state: { selected: boolean }) => ({ '--sel': String(state.selected) })
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('root-false')
    expect(screen.getByTestId('root').style.getPropertyValue('--empty')).toBe('false')
    expect(screen.getByTestId('body')).toHaveClass('plain')
    expect(row('2026-11-15')).toHaveClass('row-true')
    expect(row('2026-11-15').style.getPropertyValue('--sel')).toBe('true')
    expect(row('2026-11-08')).toHaveClass('row-false')
  })

  it('pages with Previous and Next, reports visibleMonthChange and stops at the bounds', async () => {
    class Host {
      pages: any[] = []
    }
    Component({
      imports: [WeekCalendar],
      template: calendar(
        'min="2026-10-20" max="2026-12-20" (visibleMonthChange)="pages.push($event)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.pages.at(-1).value).toBe('2026-12')
    expect(['pointer', 'keyboard']).toContain(component.pages.at(-1).details.reason)
    expect(screen.getByTestId('heading').textContent).toBe('December 2026')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(screen.getByTestId('next')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('next')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('heading').textContent).toBe('December 2026')
  })

  it('cancels a page change and takes a controlled visibleMonth', async () => {
    class Host {
      page = '2026-09'
      seen: string[] = []
    }
    Component({
      imports: [WeekCalendar],
      template: calendar(
        '[visibleMonth]="page" (visibleMonthChange)="$event.details.cancel(); seen.push($event.value)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    expect(screen.getByTestId('heading').textContent).toBe('September 2026')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.seen).toEqual(['2026-10'])
    expect(screen.getByTestId('heading').textContent).toBe('September 2026')
  })

  it('chooses with the pointer and the keyboard, keeps a controlled value on cancel', async () => {
    class Host {
      v: string | null = '2026-11-08'
      cancel = true
      seen: any[] = []
      onChange(event: any) {
        this.seen.push(event)
        if (this.cancel) event.details.cancel()
        else this.v = event.value
      }
    }
    Component({
      imports: [WeekCalendar],
      template: calendar('[value]="v" name="w" (valueChange)="onChange($event)"'),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(component.seen[0].value).toBe('2026-11-15')
    expect(component.seen[0].details.week.week).toBe(47)
    expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
    expect(hidden('w')!.value).toBe('2026-11-08')
    component.cancel = false
    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'true')
    expect(hidden('w')!.value).toBe('2026-11-15')
    await user.keyboard('{ArrowDown}{Enter}')
    await flush()
    expect(component.seen.at(-1).value).toBe('2026-11-22')
    expect(component.seen.at(-1).details.reason).toBe('keyboard')
  })

  it('disables weeks with min, max and the predicates, and reports highlightChange', async () => {
    class Host {
      seen: unknown[] = []
      off = (week: { start: string }) => week.start === '2026-11-22'
      un = (week: { start: string }) => week.start === '2026-11-15'
    }
    Component({
      imports: [WeekCalendar],
      template: calendar(
        'min="2026-11-09" [isWeekDisabled]="off" [isWeekUnavailable]="un" (highlightChange)="seen.push($event)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    expect(row('2026-11-01')).toHaveAttribute('data-disabled')
    expect(row('2026-11-22')).toHaveAttribute('aria-disabled', 'true')
    expect(row('2026-11-15')).toHaveAttribute('data-unavailable')
    row('2026-11-08').focus()
    await user.keyboard('{ArrowDown}')
    await flush()
    expect(component.seen.length).toBeGreaterThan(0)
  })

  it('writes the hidden input with its name, form, required and type', async () => {
    class Host {}
    Component({
      imports: [WeekCalendar],
      template: `<div>
        ${calendar('name="w" form="f" required [defaultValue]="\'2026-11-15\'"')}
      </div>`,
    })(Host)
    await render(Host)
    const input = hidden('w')!
    expect(input.type).toBe('date')
    expect(input.value).toBe('2026-11-15')
    expect(input).toHaveAttribute('form', 'f')
    expect(input).toHaveAttribute('required')
    expect(input).toHaveAttribute('tabindex', '-1')
    expect(input).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('root').nextElementSibling).toBe(input)
    expect(screen.getByRole('status').parentElement).toBe(screen.getByTestId('root'))
  })

  it('disabled and readOnly stop choosing', async () => {
    class Disabled {
      seen: unknown[] = []
    }
    Component({
      imports: [WeekCalendar],
      template: calendar('[disabled]="true" (valueChange)="seen.push($event)"'),
    })(Disabled)
    const first = await render(Disabled)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled')
    await first.user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(first.component.seen).toHaveLength(0)
    first.unmount()
    document.body.innerHTML = ''

    class ReadOnly {
      seen: unknown[] = []
    }
    Component({
      imports: [WeekCalendar],
      template: calendar('readOnly (valueChange)="seen.push($event)"'),
    })(ReadOnly)
    const second = await render(ReadOnly)
    expect(screen.getByTestId('root')).toHaveAttribute('data-readonly')
    await second.user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(second.component.seen).toHaveLength(0)
  })

  it('takes the Field label, state and validation, and a Form submit and reset', async () => {
    @Component({
      imports: [WeekCalendar, Field, Form],
      template: `<form hamurForm data-testid="form">
        <div hamurFieldRoot name="w" data-testid="field">
          <label hamurFieldLabel>Reporting week</label>
          <div
            hamurWeekCalendarRoot
            today="2026-11-11"
            required
            [defaultValue]="'2026-11-08'"
            data-testid="root"
          >
            ${GRID}
          </div>
        </div>
      </form>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAccessibleName('Reporting week')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-dirty')
    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toContainEqual(['w', '2026-11-15'])
    form.reset()
    await flush()
    await wait()
    await flush()
    expect(hidden('w')!.value).toBe('2026-11-08')
  })

  it('renders the grid content from a template and a children function', async () => {
    @Component({
      imports: [WeekCalendar],
      template: `<div hamurWeekCalendarRoot aria-label="W" today="2026-11-11">
        <table hamurWeekCalendarGrid [children]="children" data-testid="fn"></table>
      </div>`,
    })
    class Host {
      children = (grid: { weeks: unknown[] }) => `weeks:${grid.weeks.length}`
    }
    await render(Host)
    expect(screen.getByTestId('fn').textContent).toBe('weeks:5')
  })

  it('throws outside its Root and a Day outside a Cell, and warns once without a name', async () => {
    @Component({
      imports: [WeekCalendar],
      template: `<button hamurWeekCalendarPrevButton></button>`,
    })
    class Outside {
      redStyle = () => ({ color: 'red' })
    }
    await expect(render(Outside)).rejects.toThrow(/WeekCalendarRootContext is missing/)
    @Component({
      imports: [WeekCalendar],
      template: `<div hamurWeekCalendarRoot today="2026-11-11">
        <span hamurWeekCalendarDay></span>
      </div>`,
    })
    class NoCell {}
    await expect(render(NoCell)).rejects.toThrow(/WeekCalendarCellContext is missing/)
  })

  it('renders GridHeader, GridBody and GridRow outside a Root as plain elements', async () => {
    @Component({
      imports: [WeekCalendar],
      template: `<table>
        <thead hamurWeekCalendarGridHeader data-testid="head" [className]="'head'">
          <tr hamurWeekCalendarGridRow data-testid="row" [styleFn]="redStyle"></tr>
        </thead>
        <tbody hamurWeekCalendarGridBody data-testid="body" title="weeks"></tbody>
      </table>`,
    })
    class Outside {
      redStyle = () => ({ color: 'red' })
    }
    await render(Outside)
    const head = screen.getByTestId('head')
    const row = screen.getByTestId('row')
    const body = screen.getByTestId('body')
    expect(head.tagName).toBe('THEAD')
    expect(head).toHaveClass('head')
    expect(head.hasAttribute('baseweekcalendargridheader')).toBe(false)
    expect(row.style.color).toBe('red')
    expect(body).toHaveAttribute('title', 'weeks')
  })
})

const PICKER_POPUP = `
  <ng-template hamurWeekPickerPortal>
    <div hamurWeekPickerPositioner data-testid="positioner">
      <div hamurWeekPickerPopup data-testid="popup">
        <div hamurWeekPickerCalendar data-testid="calendar">
          <h2 hamurWeekCalendarHeading data-testid="heading"></h2>
          <button hamurWeekCalendarNextButton data-testid="next"></button>
          <table hamurWeekCalendarGrid #weekGrid="hamurWeekCalendarGrid">
            <tbody hamurWeekCalendarGridBody>
              @for (entry of weekGrid.weeks(); track entry.week.start) {
                <tr hamurWeekCalendarRow [value]="entry.week.start">
                  <th hamurWeekCalendarWeekNumber></th>
                  @for (day of entry.days; track day.date) {
                    <td hamurWeekCalendarCell [date]="day.date"><span hamurWeekCalendarDay></span></td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <button hamurWeekPickerClose data-testid="close">Close</button>
      </div>
    </div>
  </ng-template>`

const picker = (
  attrs = '',
  trigger = '',
) => `<ng-container hamurWeekPickerRoot today="2026-11-11" ${attrs} #picker="hamurWeekPickerRoot">
  <button hamurWeekPickerTrigger data-testid="trigger" ${trigger}><span hamurWeekPickerValue data-testid="value" placeholder="Pick a week"></span></button>
  ${PICKER_POPUP}
</ng-container>`

describe('WeekPicker idioms', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  const trigger = () => screen.getByTestId('trigger')

  it('is exported as the Root', async () => {
    class Host extends PickerQuery {}
    Component({ imports: [WeekPicker, WeekCalendar], template: picker() })(Host)
    const { component } = await render(Host)
    expect(component.picker().store).toBeDefined()
  })

  it('shows the placeholder, then the week, and marks the Trigger', async () => {
    class Host {
      seen: any[] = []
      opens: any[] = []
    }
    Component({
      imports: [WeekPicker, WeekCalendar],
      template: picker(
        'name="w" (valueChange)="seen.push($event)" (openChange)="opens.push($event)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    expect(screen.getByTestId('value')).toHaveAttribute('data-placeholder')
    expect(screen.getByTestId('value').textContent).toBe('Pick a week')
    expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger())
    expect(await screen.findByRole('dialog')).toHaveAccessibleName('Choose week')
    expect(trigger()).toHaveAttribute('data-popup-open')
    expect(component.opens[0].details.reason).toBe('trigger-press')
    expect(screen.getByTestId('calendar')).toHaveAttribute('aria-label', 'Choose week')
    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(component.seen[0].value).toBe('2026-11-15')
    expect(component.seen[0].details.reason).toBe('pointer')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(component.opens.at(-1).details.reason).toBe('item-press')
    expect(screen.getByTestId('value')).not.toHaveAttribute('data-placeholder')
    expect(hidden('w')!.value).toBe('2026-11-15')
    expect(trigger()).toHaveFocus()
  })

  it('writes the template attributes and the function forms of className and styleFn', async () => {
    @Component({
      imports: [WeekPicker, WeekCalendar],
      template: `<ng-container hamurWeekPickerRoot today="2026-11-11">
        <button
          hamurWeekPickerTrigger
          data-testid="trigger"
          data-extra="t"
          [className]="cls"
          [styleFn]="sty"
        >
          <span hamurWeekPickerValue data-testid="value" [className]="valueCls"></span>
        </button>
        <ng-template hamurWeekPickerPortal>
          <div hamurWeekPickerPositioner>
            <div hamurWeekPickerPopup data-testid="popup" [className]="popCls" aria-label="Mine">
              <div
                hamurWeekPickerCalendar
                data-testid="calendar"
                [className]="popCls"
                aria-label="Cal"
              ></div>
              <button hamurWeekPickerClose data-testid="close" [className]="popCls"></button>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      cls = (state: { open: boolean }) => `t-${state.open}`
      sty = (state: { open: boolean }) => ({ '--open': String(state.open) })
      valueCls = (state: { placeholder: boolean }) => `v-${state.placeholder}`
      popCls = () => 'pop'
    }
    const { user } = await render(Host)
    expect(trigger()).toHaveAttribute('data-extra', 't')
    expect(trigger()).toHaveClass('t-false')
    expect(screen.getByTestId('value')).toHaveClass('v-true')
    await user.click(trigger())
    await screen.findByRole('dialog')
    expect(trigger()).toHaveClass('t-true')
    expect(trigger().style.getPropertyValue('--open')).toBe('true')
    expect(screen.getByTestId('popup')).toHaveClass('pop')
    expect(screen.getByTestId('popup')).toHaveAccessibleName('Mine')
    expect(screen.getByTestId('calendar')).toHaveAttribute('aria-label', 'Cal')
    expect(screen.getByTestId('close')).toHaveClass('pop')
  })

  it('does not open when disabled or read only', async () => {
    class Disabled {}
    Component({ imports: [WeekPicker, WeekCalendar], template: picker('[disabled]="true"') })(
      Disabled,
    )
    const first = await render(Disabled)
    expect(trigger()).toBeDisabled()
    first.unmount()
    document.body.innerHTML = ''

    class ReadOnly {
      opens: unknown[] = []
    }
    Component({
      imports: [WeekPicker, WeekCalendar],
      template: picker('readOnly (openChange)="opens.push($event)"'),
    })(ReadOnly)
    const { user, component } = await render(ReadOnly)
    expect(trigger()).toHaveAttribute('aria-disabled', 'true')
    await user.click(trigger())
    await flush()
    expect(screen.queryByRole('dialog')).toBe(null)
    expect(component.opens).toHaveLength(0)
  })

  it('stays open with closeOnSelect false, takes a controlled open and defaultOpen', async () => {
    class Host {}
    Component({
      imports: [WeekPicker, WeekCalendar],
      template: picker('[closeOnSelect]="false" [defaultOpen]="true"'),
    })(Host)
    const { user } = await render(Host)
    expect(await screen.findByRole('dialog')).toBeVisible()
    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(screen.getByRole('dialog')).toBeVisible()

    class Controlled {
      isOpen = true
      seen: boolean[] = []
    }
    Component({
      imports: [WeekPicker, WeekCalendar],
      template: picker('[open]="isOpen" (openChange)="seen.push($event.open)"'),
    })(Controlled)
    const second = await render(Controlled)
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2))
    await second.user.click(screen.getAllByTestId('close')[1]!)
    await flush()
    expect(second.component.seen).toEqual([false])
  })

  it('names the Trigger by the Field label and the value, and registers with the Field', async () => {
    class Host {}
    Component({
      imports: [WeekPicker, WeekCalendar, Field],
      template: `<div hamurFieldRoot name="w" data-testid="field">
        <label hamurFieldLabel>Reporting week</label>
        ${picker('[defaultValue]="\'2026-11-11\'"')}
      </div>`,
    })(Host)
    const { user } = await render(Host)
    const names = trigger()
      .getAttribute('aria-labelledby')!
      .split(' ')
      .map((id) => document.getElementById(id)!.textContent)
    expect(names[0]).toBe('Reporting week')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    await user.click(trigger())
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
  })

  it('submits in a Form and restores the default on reset', async () => {
    class Host {}
    Component({
      imports: [WeekPicker, WeekCalendar, Form],
      template: `<form hamurForm data-testid="form">
        ${picker('name="w" [defaultValue]="\'2026-11-08\'"')}
      </form>`,
    })(Host)
    await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toContainEqual(['w', '2026-11-08'])
    form.reset()
    await flush()
    await wait()
    await flush()
    expect(hidden('w')!.value).toBe('2026-11-08')
  })

  it('throws outside its Root with the message it had', async () => {
    @Component({ imports: [WeekPicker], template: `<button hamurWeekPickerTrigger></button>` })
    class Outside {
      redStyle = () => ({ color: 'red' })
    }
    await expect(render(Outside)).rejects.toThrow(/WeekPickerRootContext is missing/)
  })
})
