import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'

export default function CalendarViewsExample() {
  const [view, setView] = React.useState('day')
  const [value, setValue] = React.useState<string | null>('2026-11-12')
  return (
    <div className="stack">
      <Calendar.Root
        className="calendar"
        aria-label="Start date"
        locale="en-US"
        today="2026-11-07"
        defaultValue="2026-11-12"
        onValueChange={(next) => setValue(next)}
        onViewChange={(next) => setView(next)}
      >
        <div className="calendar-header">
          <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
          <div className="calendar-caption">
            <Calendar.Heading className="calendar-heading" />
            <Calendar.ViewTrigger className="calendar-view-trigger">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </Calendar.ViewTrigger>
          </div>
          <Calendar.NextButton className="calendar-nav">›</Calendar.NextButton>
        </div>
        <Calendar.Grid className="calendar-grid">
          {(grid) => (
            <>
              <Calendar.GridHeader>
                <Calendar.GridRow>
                  {grid.weekdays.map((weekday) => (
                    <Calendar.HeaderCell
                      key={weekday.index}
                      weekday={weekday.index}
                      className="calendar-weekday"
                    />
                  ))}
                </Calendar.GridRow>
              </Calendar.GridHeader>
              <Calendar.GridBody>
                {grid.weeks.map((week, index) => (
                  <Calendar.GridRow key={index}>
                    {week.map((day) => (
                      <Calendar.Cell key={day.date} date={day.date} className="calendar-cell">
                        <Calendar.Day className="calendar-day" />
                      </Calendar.Cell>
                    ))}
                  </Calendar.GridRow>
                ))}
              </Calendar.GridBody>
            </>
          )}
        </Calendar.Grid>
        <Calendar.MonthGrid className="calendar-grid">
          {(grid) => (
            <Calendar.GridBody>
              {grid.rows.map((row, index) => (
                <Calendar.GridRow key={index}>
                  {row.map((cell) => (
                    <Calendar.Cell
                      key={cell.month}
                      month={cell.month}
                      className="calendar-cell calendar-period-cell"
                    >
                      <Calendar.Month className="calendar-period" />
                    </Calendar.Cell>
                  ))}
                </Calendar.GridRow>
              ))}
            </Calendar.GridBody>
          )}
        </Calendar.MonthGrid>
        <Calendar.YearGrid className="calendar-grid">
          {(grid) => (
            <Calendar.GridBody>
              {grid.rows.map((row, index) => (
                <Calendar.GridRow key={index}>
                  {row.map((cell) => (
                    <Calendar.Cell
                      key={cell.year}
                      year={cell.year}
                      className="calendar-cell calendar-period-cell"
                    >
                      <Calendar.Year className="calendar-period" />
                    </Calendar.Cell>
                  ))}
                </Calendar.GridRow>
              ))}
            </Calendar.GridBody>
          )}
        </Calendar.YearGrid>
      </Calendar.Root>
      <p className="muted">
        View: {view}. Date: {value ?? 'none'}
      </p>
    </div>
  )
}
