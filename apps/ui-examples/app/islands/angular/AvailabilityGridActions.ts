import { Component, signal } from '@angular/core'
import { AvailabilityGrid, addAvailabilityRanges } from '@hamur/ui-angular/availability-grid'
import type { AvailabilityPaintMode, AvailabilityRange } from '@hamur/ui-angular/availability-grid'
import { Toggle } from '@hamur/ui-angular/toggle'
import { ToggleGroup } from '@hamur/ui-angular/toggle-group'

function copyMonday(value: readonly AvailabilityRange[]) {
  const monday = value.filter((painted) => painted.day === 1)
  const rest = value.filter((painted) => ![2, 3, 4, 5].includes(painted.day as number))
  return addAvailabilityRanges(
    rest,
    ([2, 3, 4, 5] as const).flatMap((day) => monday.map((painted) => ({ ...painted, day }))),
  )
}

const lunch = (_day: unknown, time: string) => time === '12:00' || time === '12:30'

@Component({
  selector: 'availability-grid-actions-example',
  imports: [AvailabilityGrid, Toggle, ToggleGroup],
  template: `
    <div class="availability-stack">
      <div
        hamurToggleGroup
        class="availability-brush"
        aria-label="Brush"
        [value]="[brush()]"
        (valueChange)="pick($event.value)"
      >
        <button hamurToggle class="toggle" value="auto">Auto</button>
        <button hamurToggle class="toggle" value="add">Paint</button>
        <button hamurToggle class="toggle" value="remove">Erase</button>
      </div>
      <div
        hamurAvailabilityGridRoot
        class="availability"
        [days]="days"
        minTime="09:00"
        maxTime="17:00"
        [isSlotUnavailable]="lunch"
        [paintMode]="brush()"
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
      <div class="row">
        <button type="button" class="button" (click)="copy()">Copy Monday to the week</button>
        <button type="button" class="button" (click)="value.set([])">Clear</button>
      </div>
    </div>
  `,
})
export default class Example {
  readonly days = [1, 2, 3, 4, 5] as const
  readonly labels = { grid: 'Office hours' }
  readonly lunch = lunch
  readonly value = signal<readonly AvailabilityRange[]>([{ day: 1, start: '09:00', end: '12:00' }])
  readonly brush = signal<AvailabilityPaintMode>('auto')

  pick(next: readonly string[]) {
    if (next[0]) this.brush.set(next[0] as AvailabilityPaintMode)
  }

  copy() {
    this.value.set(copyMonday(this.value()))
  }
}
