import { Component } from '@angular/core'
import { AvailabilityGrid } from '@hamur/ui-angular/availability-grid'
import type { AvailabilityResponse } from '@hamur/ui-angular/availability-grid'

const days = ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12'] as const

const responses: AvailabilityResponse[] = [
  {
    id: 'ada',
    label: 'Ada',
    value: [
      { day: '2026-03-09', start: '09:00', end: '13:00' },
      { day: '2026-03-10', start: '13:00', end: '17:00' },
      { day: '2026-03-12', start: '10:00', end: '16:00' },
    ],
  },
  {
    id: 'ben',
    label: 'Ben',
    value: [
      { day: '2026-03-09', start: '11:00', end: '15:00' },
      { day: '2026-03-11', start: '09:00', end: '12:00' },
      { day: '2026-03-12', start: '12:00', end: '17:00' },
    ],
  },
  {
    id: 'cem',
    label: 'Cem',
    value: [
      { day: '2026-03-09', start: '10:00', end: '12:00' },
      { day: '2026-03-10', start: '14:00', end: '16:00' },
      { day: '2026-03-12', start: '13:00', end: '15:00' },
    ],
  },
  {
    id: 'dee',
    label: 'Dee',
    value: [
      { day: '2026-03-11', start: '10:00', end: '14:00' },
      { day: '2026-03-12', start: '13:00', end: '17:00' },
    ],
  },
  {
    id: 'eve',
    label: 'Eve',
    value: [{ day: '2026-03-12', start: '15:00', end: '17:00' }],
  },
]

@Component({
  selector: 'availability-grid-poll-example',
  imports: [AvailabilityGrid],
  template: `
    <div class="availability-stack">
      <div
        hamurAvailabilityGridRoot
        class="availability"
        [days]="days"
        minTime="09:00"
        maxTime="17:00"
        [slotDuration]="60"
        [responses]="responses"
        [readOnly]="true"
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
        <div class="availability-footer">
          <div hamurAvailabilityGridActiveCell class="availability-active"></div>
          <div hamurAvailabilityGridLegend class="availability-legend">
            @for (level of levels; track level) {
              <span
                hamurAvailabilityGridLegendItem
                [level]="level"
                class="availability-level"
              ></span>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly days = days
  readonly responses = responses
  readonly labels = { grid: 'Team meeting' }
  readonly levels = [0, 1, 2, 3, 4]
}
