import * as React from 'react'
import { AvailabilityGrid, addAvailabilityRanges } from '@hamur/ui-react/availability-grid'
import type { AvailabilityPaintMode, AvailabilityRange } from '@hamur/ui-react/availability-grid'
import { Toggle } from '@hamur/ui-react/toggle'
import { ToggleGroup } from '@hamur/ui-react/toggle-group'

function copyMonday(value: readonly AvailabilityRange[]) {
  const monday = value.filter((painted) => painted.day === 1)
  const rest = value.filter((painted) => ![2, 3, 4, 5].includes(painted.day as number))
  return addAvailabilityRanges(
    rest,
    ([2, 3, 4, 5] as const).flatMap((day) => monday.map((painted) => ({ ...painted, day }))),
  )
}

const lunch = (_day: unknown, time: string) => time === '12:00' || time === '12:30'

export default function AvailabilityGridActionsExample() {
  const [value, setValue] = React.useState<readonly AvailabilityRange[]>([
    { day: 1, start: '09:00', end: '12:00' },
  ])
  const [brush, setBrush] = React.useState<AvailabilityPaintMode>('auto')
  return (
    <div className="availability-stack">
      <ToggleGroup
        className="availability-brush"
        aria-label="Brush"
        value={[brush]}
        onValueChange={(next) => next[0] && setBrush(next[0] as AvailabilityPaintMode)}
      >
        <Toggle className="toggle" value="auto">
          Auto
        </Toggle>
        <Toggle className="toggle" value="add">
          Paint
        </Toggle>
        <Toggle className="toggle" value="remove">
          Erase
        </Toggle>
      </ToggleGroup>
      <AvailabilityGrid.Root
        className="availability"
        days={[1, 2, 3, 4, 5]}
        minTime="09:00"
        maxTime="17:00"
        isSlotUnavailable={lunch}
        paintMode={brush}
        value={value}
        onValueChange={setValue}
        labels={{ grid: 'Office hours' }}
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
      <div className="row">
        <button type="button" className="button" onClick={() => setValue(copyMonday(value))}>
          Copy Monday to the week
        </button>
        <button type="button" className="button" onClick={() => setValue([])}>
          Clear
        </button>
      </div>
    </div>
  )
}
