import * as React from 'react'
import { MonthCalendar } from '@hamur/ui-react/month-calendar'

const isSummerBreak = (month: string) => month.endsWith('-07') || month.endsWith('-08')

export default function MonthCalendarLimitsExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div className="stack">
      <MonthCalendar.Root
        className="calendar"
        aria-label="Course start"
        aria-describedby="month-calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        max="2027-10"
        isMonthUnavailable={isSummerBreak}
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
      <p id="month-calendar-limits-rule" className="muted">
        From November 2026 to October 2027. No course starts in July or August.
      </p>
      <p className="muted">Start: {value ?? 'none'}</p>
    </div>
  )
}
