import { Component, signal } from '@angular/core'
import { AvailabilityGrid } from '@hamur/ui-angular/availability-grid'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'availability-grid-form-example',
  imports: [AvailabilityGrid, Field, Form],
  template: `
    <form
      hamurForm
      class="availability-stack"
      (formSubmit)="onFormSubmit($event.values)"
      (reset)="sent.set('')"
    >
      <div hamurFieldRoot name="interview" class="field">
        <label hamurFieldLabel>Times you can interview</label>
        <div
          hamurAvailabilityGridRoot
          class="availability"
          [days]="days"
          minTime="09:00"
          maxTime="17:00"
          [slotDuration]="60"
          [required]="true"
        >
          <table
            hamurAvailabilityGridGrid
            class="availability-table"
            #grid="hamurAvailabilityGridGrid"
          >
            <thead hamurAvailabilityGridGridHeader>
              <tr hamurAvailabilityGridGridRow>
                <td></td>
                @for (day of grid.layout().days; track day.day) {
                  <th hamurAvailabilityGridDayHeader [day]="day.day"></th>
                }
              </tr>
            </thead>
            <tbody hamurAvailabilityGridGridBody>
              @for (row of grid.layout().rows; track row.time) {
                <tr hamurAvailabilityGridGridRow>
                  <th hamurAvailabilityGridTimeHeader [time]="row.time"></th>
                  @for (day of grid.layout().days; track day.day) {
                    <td hamurAvailabilityGridCell [day]="day.day" [time]="row.time"></td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div hamurFieldError class="error" match="valueMissing">Paint at least one time.</div>
      </div>
      <div class="row">
        <button type="reset" class="button">Reset</button>
        <button type="submit" class="button">Send</button>
      </div>
      @if (sent()) {
        <pre class="output">{{ sent() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  readonly days = [1, 2, 3, 4, 5] as const
  readonly sent = signal('')

  onFormSubmit(values: Record<string, unknown>) {
    this.sent.set(JSON.stringify(values['interview']))
  }
}
