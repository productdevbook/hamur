import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { WeekCalendar } from '../src/week-calendar'
import { WeekPicker } from '../src/week-picker'
import { flush, render, screen, waitFor } from './helpers'
import { compositions } from './ssr/compositions'
import { hydrate, serverRender } from './ssr/harness'

const POPUP = `
  <ng-template hamurWeekPickerPortal>
    <div hamurWeekPickerPositioner>
      <div hamurWeekPickerPopup>
        <div hamurWeekPickerCalendar>
          <h2 hamurWeekCalendarHeading data-testid="heading"></h2>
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

const valueText = (week: number, start: string, end: string) =>
  `Week ${week}, ${new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  }).formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`))}`
const WEEK_46 = valueText(46, '2026-11-08', '2026-11-14')

const trigger = () => screen.getByTestId('trigger')
const row = (start: string) => document.querySelector<HTMLElement>(`tr[data-value="${start}"]`)!
const labelledName = (element: HTMLElement) =>
  element
    .getAttribute('aria-labelledby')!
    .split(' ')
    .map((id) => element.ownerDocument.getElementById(id)!.textContent)
    .join(' ')

describe('WeekPicker smoke', () => {
  it('opens on the value, chooses a week, closes and names the trigger with it', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [WeekPicker, WeekCalendar, Field],
      template: `<div hamurFieldRoot>
        <label hamurFieldLabel>Reporting week</label>
        <ng-container
          hamurWeekPickerRoot
          name="week"
          today="2026-11-11"
          [defaultValue]="'2026-11-11'"
          (valueChange)="onValueChange($event)"
        >
          <button hamurWeekPickerTrigger data-testid="trigger">
            <span hamurWeekPickerValue></span>
          </button>
          ${POPUP}
        </ng-container>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    const { user } = await render(Host)
    expect(trigger().textContent!.trim()).toBe(WEEK_46)
    expect(labelledName(trigger())).toBe(`Reporting week ${WEEK_46}`)
    expect(document.querySelector<HTMLInputElement>('input[name="week"]')!.value).toBe('2026-11-08')

    await user.click(trigger())
    const popup = await screen.findByRole('dialog')
    expect(popup).toHaveAccessibleName('Choose week')
    expect(screen.getByRole('group', { name: 'Choose week' })).not.toBe(null)
    await waitFor(() => expect(row('2026-11-08')).toHaveFocus())
    expect(screen.getByTestId('close')).toHaveAccessibleName('Close')

    await user.keyboard('{ArrowDown}{Enter}')
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('2026-11-15')
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('keyboard')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(trigger()).toHaveFocus()
    expect(trigger().textContent!.trim()).toBe(valueText(47, '2026-11-15', '2026-11-21'))
  })

  it('renders the value from a hamurWeekPickerValueContent template', async () => {
    @Component({
      imports: [WeekPicker],
      template: `<ng-container hamurWeekPickerRoot weekRule="iso" [defaultValue]="'2026-12-31'">
        <button hamurWeekPickerTrigger data-testid="trigger">
          <span hamurWeekPickerValue>
            <ng-template hamurWeekPickerValueContent let-week
              >W{{ week?.week }} of {{ week?.weekYear }}</ng-template
            >
          </span>
        </button>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(trigger().textContent!.trim()).toBe('W53 of 2026')
  })

  it('keeps the server trigger when hydrating and names it by the label and the week', async () => {
    const root = compositions['week-picker']
    const { html } = await serverRender(root)
    let server: HTMLElement | null = null
    const hydrated = await hydrate(root, html, () => {
      server = document.querySelector('button')
    })
    try {
      expect(hydrated.messages).toEqual([])
      const button = document.querySelector<HTMLElement>('button')!
      expect(button).toBe(server)
      expect(button.textContent).toBe(WEEK_46)
      await waitFor(() => expect(labelledName(button)).toBe(`Reporting week ${WEEK_46}`))
    } finally {
      hydrated.destroy()
    }
  })
})
