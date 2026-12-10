import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'calendar-form-example',
  imports: [Form, Field, Calendar],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="arrival" class="field">
        <label hamurFieldLabel class="calendar-label">Arrival</label>
        <div hamurCalendarRoot class="calendar" locale="en-US" today="2026-11-07" required>
          <div class="calendar-header">
            <button hamurCalendarPrevButton class="calendar-nav">‹</button>
            <h2 hamurCalendarHeading class="calendar-heading"></h2>
            <button hamurCalendarNextButton class="calendar-nav">›</button>
          </div>
          <table hamurCalendarGrid class="calendar-grid" #grid="hamurCalendarGrid">
            <thead hamurCalendarGridHeader>
              <tr hamurCalendarGridRow>
                @for (weekday of grid.weekdays(); track weekday.index) {
                  <th
                    hamurCalendarHeaderCell
                    [weekday]="weekday.index"
                    class="calendar-weekday"
                  ></th>
                }
              </tr>
            </thead>
            <tbody hamurCalendarGridBody>
              @for (week of grid.weeks(); track $index) {
                <tr hamurCalendarGridRow>
                  @for (day of week; track day.date) {
                    <td hamurCalendarCell [date]="day.date" class="calendar-cell">
                      <span hamurCalendarDay class="calendar-day"></span>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Book</button>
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
