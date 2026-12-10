import * as React from 'react'
import { WeekCalendar } from '@hamur/ui-react/week-calendar'

const isBooked = (week: { start: string }) => week.start === '2026-11-22'

export default function WeekCalendarLimitsExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div className="stack">
      <WeekCalendar.Root
        className="calendar"
        aria-label="Sprint"
        aria-describedby="week-calendar-limits-rule"
        locale="en-US"
        today="2026-11-11"
        min="2026-11-08"
        max="2026-12-13"
        isWeekUnavailable={isBooked}
        onValueChange={(next) => setValue(next)}
      >
        <div className="calendar-header">
          <WeekCalendar.PrevButton className="calendar-nav">‹</WeekCalendar.PrevButton>
          <WeekCalendar.Heading className="calendar-heading" />
          <WeekCalendar.NextButton className="calendar-nav">›</WeekCalendar.NextButton>
        </div>
        <WeekCalendar.Grid className="calendar-grid week-calendar-grid">
          {(grid) => (
            <>
              <WeekCalendar.GridHeader>
                <WeekCalendar.GridRow>
                  <WeekCalendar.WeekNumberHeaderCell className="calendar-weekday">
                    Wk
                  </WeekCalendar.WeekNumberHeaderCell>
                  {grid.weekdays.map((weekday) => (
                    <WeekCalendar.HeaderCell
                      key={weekday.index}
                      weekday={weekday.index}
                      className="calendar-weekday"
                    />
                  ))}
                </WeekCalendar.GridRow>
              </WeekCalendar.GridHeader>
              <WeekCalendar.GridBody>
                {grid.weeks.map(({ week, days }) => (
                  <WeekCalendar.Row
                    key={week.start}
                    value={week.start}
                    className="week-calendar-row"
                  >
                    <WeekCalendar.WeekNumber className="week-calendar-number" />
                    {days.map((day) => (
                      <WeekCalendar.Cell
                        key={day.date}
                        date={day.date}
                        className="week-calendar-cell"
                      >
                        <WeekCalendar.Day className="calendar-day" />
                      </WeekCalendar.Cell>
                    ))}
                  </WeekCalendar.Row>
                ))}
              </WeekCalendar.GridBody>
            </>
          )}
        </WeekCalendar.Grid>
      </WeekCalendar.Root>
      <p id="week-calendar-limits-rule" className="muted">
        Weeks from November 8 to December 13. The week of November 22 is booked.
      </p>
      <p className="muted">Sprint: {value ?? 'none'}</p>
    </div>
  )
}
