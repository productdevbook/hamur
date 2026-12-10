import * as React from 'react'
import { MonthCalendar } from '@hamur/ui-react/month-calendar'

export default function MonthCalendarMultipleExample() {
  const [value, setValue] = React.useState<string[]>(['2026-03', '2026-06'])
  return (
    <div className="stack">
      <MonthCalendar.Root
        className="calendar"
        aria-label="Payout months"
        locale="en-US"
        today="2026-11-07"
        multiple
        maxSelected={4}
        defaultValue={['2026-03', '2026-06']}
        onValueChange={(next) => setValue(next)}
      >
        <div className="calendar-header">
          <MonthCalendar.PrevButton className="calendar-nav">‹</MonthCalendar.PrevButton>
          <MonthCalendar.Heading className="calendar-heading" />
          <MonthCalendar.NextButton className="calendar-nav">›</MonthCalendar.NextButton>
        </div>
        <MonthCalendar.MonthGrid className="calendar-grid">
          {(grid) => (
            <MonthCalendar.GridBody>
              {grid.rows.map((row, index) => (
                <MonthCalendar.GridRow key={index}>
                  {row.map((cell) => (
                    <MonthCalendar.Cell
                      key={cell.month}
                      month={cell.month}
                      className="calendar-cell calendar-period-cell"
                    >
                      <MonthCalendar.Month className="calendar-period" />
                    </MonthCalendar.Cell>
                  ))}
                </MonthCalendar.GridRow>
              ))}
            </MonthCalendar.GridBody>
          )}
        </MonthCalendar.MonthGrid>
      </MonthCalendar.Root>
      <p className="muted">
        Selected ({value.length} of 4): {value.join(', ') || 'none'}
      </p>
    </div>
  )
}
