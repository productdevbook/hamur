import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { WeekCalendar } from '@hamur/ui-angular/week-calendar'

@Component({
  selector: 'week-calendar-form-example',
  imports: [Form, Field, WeekCalendar],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="week" class="field">
        <label hamurFieldLabel class="calendar-label">Reporting week</label>
        <div hamurWeekCalendarRoot class="calendar" locale="en-US" today="2026-11-11" required>
          <div class="calendar-header">
            <button hamurWeekCalendarPrevButton class="calendar-nav">‹</button>
            <h2 hamurWeekCalendarHeading class="calendar-heading"></h2>
            <button hamurWeekCalendarNextButton class="calendar-nav">›</button>
          </div>
          <table
            hamurWeekCalendarGrid
            class="calendar-grid week-calendar-grid"
            #grid="hamurWeekCalendarGrid"
          >
            <thead hamurWeekCalendarGridHeader>
              <tr hamurWeekCalendarGridRow>
                <th hamurWeekCalendarWeekNumberHeaderCell class="calendar-weekday">Wk</th>
                @for (weekday of grid.weekdays(); track weekday.index) {
                  <th
                    hamurWeekCalendarHeaderCell
                    [weekday]="weekday.index"
                    class="calendar-weekday"
                  ></th>
                }
              </tr>
            </thead>
            <tbody hamurWeekCalendarGridBody>
              @for (entry of grid.weeks(); track entry.week.start) {
                <tr hamurWeekCalendarRow [value]="entry.week.start" class="week-calendar-row">
                  <th hamurWeekCalendarWeekNumber class="week-calendar-number"></th>
                  @for (day of entry.days; track day.date) {
                    <td hamurWeekCalendarCell [date]="day.date" class="week-calendar-cell">
                      <span hamurWeekCalendarDay class="calendar-day"></span>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Submit</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
