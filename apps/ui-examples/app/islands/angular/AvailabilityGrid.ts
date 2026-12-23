import { Component, computed, signal } from '@angular/core'
import { AvailabilityGrid } from '@hamur/ui-angular/availability-grid'
import type { AvailabilityRange } from '@hamur/ui-angular/availability-grid'

function hoursOf(value: readonly AvailabilityRange[]) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  return value.reduce((sum, painted) => sum + minutes(painted.end) - minutes(painted.start), 0) / 60
}

@Component({
  selector: 'availability-grid-example',
  imports: [AvailabilityGrid],
  template: `
    <div class="availability-stack">
      <div
        hamurAvailabilityGridRoot
        class="availability"
        [days]="days"
        minTime="08:00"
        maxTime="18:00"
        [value]="value()"
        (valueChange)="value.set($event.value)"
        [labels]="labels"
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
      <p class="muted">{{ hours() }} hours a week</p>
    </div>
  `,
})
export default class Example {
  readonly days = [1, 2, 3, 4, 5] as const
  readonly labels = { grid: 'Working hours' }
  readonly value = signal<readonly AvailabilityRange[]>([
    { day: 1, start: '09:00', end: '12:00' },
    { day: 1, start: '13:00', end: '17:00' },
    { day: 3, start: '10:00', end: '16:00' },
  ])
  readonly hours = computed(() => hoursOf(this.value()))
}
