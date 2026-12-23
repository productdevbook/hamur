import * as React from 'react'
import { AvailabilityGrid } from '@hamur/ui-react/availability-grid'
import type { AvailabilityRange } from '@hamur/ui-react/availability-grid'

function hoursOf(value: readonly AvailabilityRange[]) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  return value.reduce((sum, painted) => sum + minutes(painted.end) - minutes(painted.start), 0) / 60
}

export default function AvailabilityGridExample() {
  const [value, setValue] = React.useState<readonly AvailabilityRange[]>([
    { day: 1, start: '09:00', end: '12:00' },
    { day: 1, start: '13:00', end: '17:00' },
    { day: 3, start: '10:00', end: '16:00' },
  ])
  return (
    <div className="availability-stack">
      <AvailabilityGrid.Root
        className="availability"
        days={[1, 2, 3, 4, 5]}
        minTime="08:00"
        maxTime="18:00"
        value={value}
        onValueChange={setValue}
        labels={{ grid: 'Working hours' }}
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
      </AvailabilityGrid.Root>
      <p className="muted">{hoursOf(value)} hours a week</p>
    </div>
  )
}
