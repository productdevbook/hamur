import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/calendar'
import { RangeCalendar } from '../src/range-calendar'
import { flush, render, screen } from './helpers'

const MONTH = `
  <button hamurCalendarPrevButton></button>
  <h2 hamurCalendarHeading data-testid="heading"></h2>
  <button hamurCalendarNextButton></button>
  <table hamurCalendarGrid #grid="hamurCalendarGrid">
    <thead hamurCalendarGridHeader>
      <tr hamurCalendarGridRow>
        @for (weekday of grid.weekdays(); track weekday.index) {
          <th hamurCalendarHeaderCell [weekday]="weekday.index"></th>
        }
      </tr>
    </thead>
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

const cell = (name: RegExp) => screen.getByRole('gridcell', { name })

describe('Calendar smoke', () => {
  it('renders the month, selects with the pointer and moves focus across a month edge', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Calendar],
      template: `<div
        hamurCalendarRoot
        aria-label="Date"
        today="2026-11-07"
        name="date"
        (valueChange)="onValueChange($event)"
      >
        ${MONTH}
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    expect(screen.getByRole('grid')).toHaveAccessibleName('November 2026')
    expect(screen.getByTestId('heading').textContent).toBe('November 2026')
    expect(screen.getAllByRole('columnheader')[0].textContent).toBe('Sun')

    const today = cell(/^Saturday, November 7, 2026, today/)
    expect(today).toHaveAttribute('aria-current', 'date')
    expect(today.querySelector('span')?.textContent).toBe('7')
    await user.click(today)
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('2026-11-07')
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('pointer')
    expect(today).toHaveAttribute('data-selected')
    expect(today).toHaveAttribute('aria-selected', 'true')
    expect(document.querySelector<HTMLInputElement>('input[name="date"]')?.value).toBe('2026-11-07')

    await user.keyboard('{ArrowRight}')
    await flush()
    expect(cell(/November 8, 2026/)).toHaveFocus()
    await user.keyboard('{PageDown}')
    await flush()
    expect(screen.getByRole('grid')).toHaveAccessibleName('December 2026')
    expect(cell(/December 8, 2026/)).toHaveFocus()
    await user.keyboard('{Enter}')
    await flush()
    expect(onValueChange.mock.calls[1][0].value).toBe('2026-12-08')
    expect(onValueChange.mock.calls[1][0].details.reason).toBe('keyboard')
  })

  it('renders an ng-template grid content with the grid as its context', async () => {
    @Component({
      imports: [Calendar],
      template: `<div hamurCalendarRoot aria-label="Date" today="2026-11-07">
        <button hamurCalendarNextButton></button>
        <table hamurCalendarGrid>
          <ng-template hamurCalendarGridContent let-grid let-weeks="weeks">
            <caption data-testid="caption">
              {{
                grid.label
              }}
            </caption>
            <tbody hamurCalendarGridBody>
              @for (week of weeks; track $index) {
                <tr hamurCalendarGridRow>
                  @for (day of week; track day.date) {
                    <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
                  }
                </tr>
              }
            </tbody>
          </ng-template>
        </table>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(cell(/November 7, 2026/)).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Next month' }))
    await flush()
    expect(cell(/December 7, 2026/)).toBeInTheDocument()
    expect(screen.queryByRole('gridcell', { name: /November 7, 2026/ })).toBeNull()
  })
})

describe('Calendar days of another visible month', () => {
  it('renders no Day, and leaves a comment, for a date another visible month shows', async () => {
    const grid = (offset: number, name: string) => `
      <table hamurCalendarGrid [offset]="${offset}" #${name}="hamurCalendarGrid" data-testid="${name}">
        <tbody hamurCalendarGridBody>
          @for (week of ${name}.weeks(); track $index) {
            <tr hamurCalendarGridRow>
              @for (day of week; track day.date) {
                <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
              }
            </tr>
          }
        </tbody>
      </table>`
    class Host {}
    Component({
      imports: [Calendar],
      template: `<div hamurCalendarRoot aria-label="Date" today="2026-11-07" [visibleMonths]="2">
        ${grid(0, 'first')}${grid(1, 'second')}
      </div>`,
    })(Host)
    await render(Host)
    const outside = (table: string) =>
      screen.getByTestId(table).querySelector('td[data-value="2026-12-02"]') as HTMLElement
    expect(outside('first')).toHaveAttribute('data-outside-month')
    expect(outside('first').querySelector('span')).toBeNull()
    expect(outside('first').lastChild?.nodeType).toBe(Node.COMMENT_NODE)
    expect(outside('second').querySelector('span')?.textContent).toBe('2')
  })
})

describe('Calendar ids', () => {
  it('names each Heading and Grid from the id of the Root, given or generated', async () => {
    @Component({
      imports: [Calendar],
      template: `<div
          hamurCalendarRoot
          aria-label="Date"
          today="2026-11-07"
          [visibleMonths]="2"
          data-testid="root"
        >
          <h2 hamurCalendarHeading [offset]="0" data-testid="h0"></h2>
          <h2 hamurCalendarHeading [offset]="1" data-testid="h1"></h2>
          <table hamurCalendarGrid [offset]="1" data-testid="grid"></table>
        </div>
        <div hamurCalendarRoot id="mine" aria-label="Other" data-testid="named">
          <h2 hamurCalendarHeading data-testid="named-heading"></h2>
        </div>`,
    })
    class Host {}
    await render(Host)
    const h0 = screen.getByTestId('h0').id
    const h1 = screen.getByTestId('h1').id
    expect(h0).toMatch(/^.+-heading-0$/)
    expect(h1).toBe(h0.replace(/-heading-0$/, '-heading-1'))
    expect(screen.getByTestId('grid')).toHaveAttribute('aria-labelledby', h1)
    expect(screen.getByTestId('named')).toHaveAttribute('id', 'mine')
    expect(screen.getByTestId('named-heading').id).toBe('mine-heading-0')
  })
})

describe('RangeCalendar smoke', () => {
  it('commits an ordered range on the second press and submits both ends', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [RangeCalendar],
      template: `<div
        hamurRangeCalendarRoot
        aria-label="Stay"
        today="2026-11-07"
        name="stay"
        (valueChange)="onValueChange($event)"
      >
        ${MONTH}
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    await user.click(cell(/November 12, 2026/))
    await flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toMatch(/choose the end date/)
    await user.hover(cell(/November 9, 2026/))
    await flush()
    expect(cell(/November 10, 2026/)).toHaveAttribute('data-preview')
    await user.click(cell(/November 9, 2026/))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toEqual({
      start: '2026-11-09',
      end: '2026-11-12',
    })
    expect(cell(/November 10, 2026/)).toHaveAttribute('data-in-range')
    expect(document.querySelector<HTMLInputElement>('input[name="stay-start"]')?.value).toBe(
      '2026-11-09',
    )
    expect(document.querySelector<HTMLInputElement>('input[name="stay-end"]')?.value).toBe(
      '2026-11-12',
    )
  })
})
