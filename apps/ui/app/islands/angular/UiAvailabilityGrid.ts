import { Component } from '@angular/core'
import {
  AvailabilityGrid,
  AvailabilityGridCell,
  AvailabilityGridDayHeader,
  AvailabilityGridGrid,
  AvailabilityGridGridBody,
  AvailabilityGridGridHeader,
  AvailabilityGridGridRow,
  AvailabilityGridTimeHeader,
} from '@hamur/ui/angular/availability-grid/availability-grid'

@Component({
  selector: 'ui-availability-grid-demo',
  imports: [
    AvailabilityGrid,
    AvailabilityGridCell,
    AvailabilityGridDayHeader,
    AvailabilityGridGrid,
    AvailabilityGridGridBody,
    AvailabilityGridGridHeader,
    AvailabilityGridGridRow,
    AvailabilityGridTimeHeader,
  ],
  template: `
    <div
      uiAvailabilityGrid
      [days]="days"
      minTime="09:00"
      maxTime="12:00"
      [slotDuration]="60"
      [defaultValue]="hours"
      [isSlotUnavailable]="blocked"
      [labels]="labels"
    >
      <table uiAvailabilityGridGrid class="availability-table" #grid="uiAvailabilityGridGrid">
        <thead uiAvailabilityGridGridHeader>
          <tr uiAvailabilityGridGridRow>
            <td></td>
            @for (day of grid.layout().days; track day.day) {
              <th uiAvailabilityGridDayHeader [day]="day.day"></th>
            }
          </tr>
        </thead>
        <tbody uiAvailabilityGridGridBody>
          @for (row of grid.layout().rows; track row.time) {
            <tr uiAvailabilityGridGridRow>
              <th uiAvailabilityGridTimeHeader [time]="row.time"></th>
              @for (day of grid.layout().days; track day.day) {
                <td uiAvailabilityGridCell [day]="day.day" [time]="row.time"></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export default class Example {
  readonly days = [1, 2, 3] as const
  readonly hours = [{ day: 1, start: '09:00', end: '11:00' }] as const
  readonly labels = { grid: 'Working hours' }
  readonly blocked = (day: number | string, time: string) => day === 2 && time === '10:00'
}
