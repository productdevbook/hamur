import { For } from 'solid-js'
import { AvailabilityGrid } from '@hamur/ui-solid/availability-grid'
import type { AvailabilityResponse } from '@hamur/ui-solid/availability-grid'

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

export default function AvailabilityGridPollExample() {
  return (
    <div class="availability-stack">
      <AvailabilityGrid.Root
        class="availability"
        days={days}
        minTime="09:00"
        maxTime="17:00"
        slotDuration={60}
        responses={responses}
        readOnly
        labels={{ grid: 'Team meeting' }}
      >
        <AvailabilityGrid.Grid class="availability-table">
          {(layout) => (
            <>
              <AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridRow>
                  <td />
                  <For each={layout.days}>
                    {(day) => <AvailabilityGrid.DayHeader day={day.day} />}
                  </For>
                </AvailabilityGrid.GridRow>
              </AvailabilityGrid.GridHeader>
              <AvailabilityGrid.GridBody>
                <For each={layout.rows}>
                  {(row) => (
                    <AvailabilityGrid.GridRow>
                      <AvailabilityGrid.TimeHeader time={row.time} />
                      <For each={layout.days}>
                        {(day) => <AvailabilityGrid.Cell day={day.day} time={row.time} />}
                      </For>
                    </AvailabilityGrid.GridRow>
                  )}
                </For>
              </AvailabilityGrid.GridBody>
            </>
          )}
        </AvailabilityGrid.Grid>
        <div class="availability-footer">
          <AvailabilityGrid.ActiveCell class="availability-active" />
          <AvailabilityGrid.Legend class="availability-legend">
            <For each={[0, 1, 2, 3, 4]}>
              {(level) => <AvailabilityGrid.LegendItem level={level} class="availability-level" />}
            </For>
          </AvailabilityGrid.Legend>
        </div>
      </AvailabilityGrid.Root>
    </div>
  )
}
