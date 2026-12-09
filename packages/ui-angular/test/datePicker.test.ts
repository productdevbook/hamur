import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/calendar'
import { DatePicker } from '../src/date-picker'
import { DateRangePicker } from '../src/date-range-picker'
import { flush, render, screen, waitFor } from './helpers'

const CALENDAR = `<div hamurDatePickerCalendar>
  <button hamurCalendarPrevButton></button>
  <h2 hamurCalendarHeading data-testid="heading"></h2>
  <button hamurCalendarNextButton></button>
  <table hamurCalendarGrid #grid="hamurCalendarGrid">
    <tbody hamurCalendarGridBody>
      @for (week of grid.weeks(); track $index) {
        <tr hamurCalendarGridRow>
          @for (day of week; track day.date) {
            <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
          }
        </tr>
      }
    </tbody>
  </table>
</div>`

const POPUP = `<ng-template hamurDatePickerPortal>
  <div hamurDatePickerPositioner>
    <div hamurDatePickerPopup>
      <button hamurDatePickerPreset data-testid="christmas" value="2026-12-25">Christmas</button>
      ${CALENDAR}
      <button hamurDatePickerClose>Close</button>
    </div>
  </div>
</ng-template>`

const cell = (date: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]:not([aria-hidden])`)!
const segment = (type: string, root: ParentNode = document) =>
  root.querySelector<HTMLInputElement>(`input[data-type="${type}"]`)!
const hidden = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

describe('DatePicker', () => {
  it('opens from the trigger, picks a day, closes and names the trigger with the date', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    @Component({
      imports: [DatePicker, Calendar],
      template: `<ng-container
        hamurDatePickerRoot
        locale="en-US"
        today="2026-11-07"
        name="birthday"
        (valueChange)="onValueChange($event)"
        (openChange)="onOpenChange($event)"
      >
        <div hamurDatePickerControl aria-label="Birthday">
          <div hamurDatePickerInput></div>
          <button hamurDatePickerTrigger data-testid="trigger">Open</button>
        </div>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      onValueChange = onValueChange
      onOpenChange = onOpenChange
    }
    await render(Host)
    const user = userEvent.setup()
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAccessibleName('Choose date')
    expect(screen.getByRole('group', { name: /Birthday/ })).not.toHaveAttribute('data-popup-open')
    await user.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Choose date' })).toBeVisible()
    expect(screen.getByRole('group', { name: /Birthday/ })).toHaveAttribute('data-popup-open')
    await waitFor(() => expect(cell('2026-11-07')).toHaveFocus())
    onOpenChange.mockClear()
    await user.click(cell('2026-11-12'))
    await flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0].value).toBe('2026-11-12')
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('pointer')
    expect(onOpenChange.mock.calls[0][0].open).toBe(false)
    expect(onOpenChange.mock.calls[0][0].details.reason).toBe('item-press')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(hidden('birthday').value).toBe('2026-11-12')
    expect(trigger).toHaveAccessibleName('Change date, Thursday, November 12, 2026')
    expect(trigger).toHaveFocus()
  })

  it('opens with Alt+ArrowDown on a segment and returns focus to it on Escape', async () => {
    const onOpenChange = vi.fn()
    @Component({
      imports: [DatePicker, Calendar],
      template: `<ng-container
        hamurDatePickerRoot
        today="2026-11-07"
        (openChange)="onOpenChange($event)"
      >
        <div hamurDatePickerControl aria-label="Birthday">
          <div hamurDatePickerInput></div>
          <button hamurDatePickerTrigger>Open</button>
        </div>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      onOpenChange = onOpenChange
    }
    await render(Host)
    const user = userEvent.setup()
    await user.click(segment('day'))
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(await screen.findByRole('dialog')).toBeVisible()
    expect(onOpenChange.mock.calls[0][0].details.reason).toBe('keyboard')
    await waitFor(() => expect(cell('2026-11-07')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(segment('day')).toHaveFocus()
  })

  it('sets the value with a preset and marks it selected', async () => {
    @Component({
      imports: [DatePicker, Calendar],
      template: `<ng-container
        hamurDatePickerRoot
        today="2026-11-07"
        name="day"
        [closeOnSelect]="false"
      >
        <div hamurDatePickerControl aria-label="Day">
          <div hamurDatePickerInput></div>
          <button hamurDatePickerTrigger data-testid="trigger">Open</button>
        </div>
        ${POPUP}
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('trigger'))
    await screen.findByRole('dialog')
    expect(screen.getByTestId('christmas')).not.toHaveAttribute('data-selected')
    await user.click(screen.getByTestId('christmas'))
    await flush()
    expect(hidden('day').value).toBe('2026-12-25')
    expect(screen.getByTestId('christmas')).toHaveAttribute('data-selected')
    expect(screen.getByTestId('heading').textContent).toBe('December 2026')
  })
})

describe('DateRangePicker', () => {
  @Component({
    imports: [DateRangePicker, Calendar],
    template: `<ng-container
      hamurDateRangePickerRoot
      locale="en-US"
      today="2026-11-07"
      name="stay"
      (valueChange)="onValueChange($event)"
    >
      <div hamurDateRangePickerControl aria-label="Stay">
        <div hamurDateRangePickerInput type="start" data-testid="start">
          <div hamurDateFieldInput></div>
        </div>
        <span hamurDateRangePickerSeparator>–</span>
        <div hamurDateRangePickerInput type="end" data-testid="end">
          <div hamurDateFieldInput></div>
        </div>
        <button hamurDateRangePickerClear></button>
        <button hamurDatePickerTrigger>Open</button>
      </div>
    </ng-container>`,
  })
  class RangeHost {
    onValueChange = vi.fn()
  }

  it('names the two inputs and keeps the static type off the element', async () => {
    await render(RangeHost)
    expect(screen.getByRole('group', { name: /^Start date/ })).toBe(screen.getByTestId('start'))
    expect(screen.getByRole('group', { name: /^End date/ })).toBe(screen.getByTestId('end'))
    expect(screen.getByTestId('end')).toHaveAttribute('data-type', 'end')
    expect(screen.getByTestId('end')).not.toHaveAttribute('type')
  })

  it("keeps a consumer's aria-label that is the other input's default name", async () => {
    @Component({
      imports: [DateRangePicker],
      template: `<ng-container hamurDateRangePickerRoot locale="en-US" today="2026-11-07">
        <div hamurDateRangePickerControl aria-label="Stay">
          <div hamurDateRangePickerInput type="start" aria-label="End date" data-testid="start">
            <div hamurDateFieldInput></div>
          </div>
        </div>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('start')).toHaveAttribute('aria-label', 'End date')
    expect(screen.getByRole('group', { name: /^End date/ })).toBe(screen.getByTestId('start'))
  })

  it('commits once both inputs are typed and submits name-start and name-end', async () => {
    const { component } = await render(RangeHost)
    const user = userEvent.setup()
    const start = screen.getByTestId('start')
    const end = screen.getByTestId('end')
    await user.click(segment('month', start))
    await user.keyboard('11032026')
    await flush()
    expect(component.onValueChange).not.toHaveBeenCalled()
    await user.click(segment('month', end))
    await user.keyboard('11092026')
    await flush()
    expect(component.onValueChange).toHaveBeenCalledTimes(1)
    expect(component.onValueChange.mock.calls[0][0].value).toEqual({
      start: '2026-11-03',
      end: '2026-11-09',
    })
    expect(hidden('stay-start').value).toBe('2026-11-03')
    expect(hidden('stay-end').value).toBe('2026-11-09')
  })

  it('clears both inputs with Clear and focuses the start', async () => {
    const { component } = await render(RangeHost)
    const user = userEvent.setup()
    const start = screen.getByTestId('start')
    await user.click(segment('month', start))
    await user.keyboard('11032026')
    await user.click(segment('month', screen.getByTestId('end')))
    await user.keyboard('11092026')
    await flush()
    component.onValueChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await flush()
    expect(component.onValueChange).toHaveBeenCalledTimes(1)
    expect(component.onValueChange.mock.calls[0][0].value).toBe(null)
    expect(segment('month', start)).toHaveValue('')
    expect(segment('month', screen.getByTestId('end'))).toHaveValue('')
    await waitFor(() => expect(segment('month', start)).toHaveFocus())
  })
})
