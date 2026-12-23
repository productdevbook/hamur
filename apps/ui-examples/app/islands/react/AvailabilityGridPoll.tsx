import { AvailabilityGrid } from '@hamur/ui-react/availability-grid'
import type { AvailabilityResponse } from '@hamur/ui-react/availability-grid'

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
    <div className="availability-stack">
      <AvailabilityGrid.Root
        className="availability"
        days={days}
        minTime="09:00"
        maxTime="17:00"
        slotDuration={60}
        responses={responses}
        readOnly
        labels={{ grid: 'Team meeting' }}
      >
        <AvailabilityGrid.Grid className="availability-table">
          {(layout) => (
            <>
              <AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridRow>
                  <td />
                  {layout.days.map((day) => (
                    <AvailabilityGrid.DayHeader key={day.day} day={day.day} />
                  ))}
                </AvailabilityGrid.GridRow>
              </AvailabilityGrid.GridHeader>
              <AvailabilityGrid.GridBody>
                {layout.rows.map((row) => (
                  <AvailabilityGrid.GridRow key={row.time}>
                    <AvailabilityGrid.TimeHeader time={row.time} />
                    {layout.days.map((day) => (
                      <AvailabilityGrid.Cell key={day.day} day={day.day} time={row.time} />
                    ))}
                  </AvailabilityGrid.GridRow>
                ))}
              </AvailabilityGrid.GridBody>
            </>
          )}
        </AvailabilityGrid.Grid>
        <div className="availability-footer">
          <AvailabilityGrid.ActiveCell className="availability-active" />
          <AvailabilityGrid.Legend className="availability-legend">
            {[0, 1, 2, 3, 4].map((level) => (
              <AvailabilityGrid.LegendItem
                key={level}
                level={level}
                className="availability-level"
              />
            ))}
          </AvailabilityGrid.Legend>
        </div>
      </AvailabilityGrid.Root>
    </div>
  )
}
