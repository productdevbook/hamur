import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { WeekCalendar } from '../src/week-calendar'
import { flush, render, screen } from './helpers'

const HEADER = `
  <thead hamurWeekCalendarGridHeader>
    <tr hamurWeekCalendarGridRow>
      <th hamurWeekCalendarWeekNumberHeaderCell>Wk</th>
      @for (weekday of grid.weekdays; track weekday.index) {
        <th hamurWeekCalendarHeaderCell [weekday]="weekday.index"></th>
      }
    </tr>
  </thead>`

const BODY = `
  <tbody hamurWeekCalendarGridBody>
    @for (entry of grid.weeks; track entry.week.start) {
      <tr hamurWeekCalendarRow [value]="entry.week.start">
        <th hamurWeekCalendarWeekNumber></th>
        @for (day of entry.days; track day.date) {
          <td hamurWeekCalendarCell [date]="day.date"><span hamurWeekCalendarDay></span></td>
        }
      </tr>
    }
  </tbody>`

const row = (start: string) => document.querySelector<HTMLElement>(`tr[data-value="${start}"]`)!

describe('WeekCalendar smoke', () => {
  it('renders the weeks from the directive, chooses a row with the pointer and the keyboard', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [WeekCalendar, Field],
      template: `<div hamurFieldRoot>
        <label hamurFieldLabel>Reporting week</label>
        <div
          hamurWeekCalendarRoot
          today="2026-11-11"
          name="week"
          (valueChange)="onValueChange($event)"
        >
          <button hamurWeekCalendarPrevButton></button>
          <h2 hamurWeekCalendarHeading data-testid="heading"></h2>
          <button hamurWeekCalendarNextButton></button>
          <table hamurWeekCalendarGrid #weekGrid="hamurWeekCalendarGrid">
            @let grid = weekGrid.grid();
            ${HEADER} ${BODY}
          </table>
        </div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    const { user } = await render(Host)
    expect(screen.getByRole('group')).toHaveAccessibleName('Reporting week')
    expect(screen.getByTestId('heading').textContent).toBe('November 2026')
    expect(screen.getByRole('grid')).toHaveAccessibleName('November 2026')
    expect(
      Array.from(document.querySelectorAll('tbody tr')).map((element) =>
        element.getAttribute('data-value'),
      ),
    ).toEqual(['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'])
    expect(row('2026-11-08')).toHaveAttribute('tabindex', '0')
    expect(row('2026-11-08').querySelector('th')!.textContent).toBe('46')

    await user.click(screen.getByRole('gridcell', { name: /November 18, 2026/ }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('2026-11-15')
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('pointer')
    expect(onValueChange.mock.calls[0][0].details.week).toEqual({
      start: '2026-11-15',
      end: '2026-11-21',
      weekYear: 2026,
      week: 47,
    })
    expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'true')
    expect(document.querySelector<HTMLInputElement>('input[name="week"]')!.value).toBe('2026-11-15')
    const status = screen.getByRole('status')
    expect(status.parentElement).toBe(screen.getByRole('group'))
    expect(status.textContent).toBe('Week 47, November 15 to 21, 2026 selected')

    await user.keyboard('{ArrowDown}')
    await flush()
    expect(row('2026-11-22')).toHaveFocus()
    await user.keyboard('{ArrowDown}{ArrowDown}')
    await flush()
    expect(screen.getByTestId('heading').textContent).toBe('December 2026')
    expect(row('2026-12-06')).toHaveFocus()
    await user.keyboard('{Enter}')
    await flush()
    expect(onValueChange.mock.calls[1][0].value).toBe('2026-12-06')
    expect(onValueChange.mock.calls[1][0].details.reason).toBe('keyboard')
  })

  it('renders the grid content from a hamurWeekCalendarGridContent template', async () => {
    @Component({
      imports: [WeekCalendar],
      template: `<div hamurWeekCalendarRoot aria-label="Week" weekRule="iso" today="2026-11-11">
        <table hamurWeekCalendarGrid>
          <ng-template hamurWeekCalendarGridContent let-grid> ${HEADER} ${BODY} </ng-template>
        </table>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(
      Array.from(document.querySelectorAll('tbody tr')).map((element) =>
        element.getAttribute('data-week'),
      ),
    ).toEqual(['44', '45', '46', '47', '48', '49'])
    expect(screen.getAllByRole('columnheader')[1].textContent).toBe('Mon')
    expect(row('2026-11-09')).toHaveAttribute('data-current')
  })
})
