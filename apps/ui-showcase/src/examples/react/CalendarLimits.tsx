import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'

// Saturday and Sunday are booked: they can hold focus but not be chosen.
const isWeekend = (date: string) => {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 || day === 6
}

export default function CalendarLimitsExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div className="stack">
      <Calendar.Root
        className="calendar"
        aria-label="Appointment"
        aria-describedby="calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11-03"
        max="2026-12-18"
        isDateUnavailable={isWeekend}
        onValueChange={(next) => setValue(next)}
      >
        <div className="calendar-header">
          <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
          <Calendar.Heading className="calendar-heading" />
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
      </Calendar.Root>
      <p id="calendar-limits-rule" className="muted">
        Weekdays from November 3 to December 18. Weekends are booked.
      </p>
      <p className="muted">Appointment: {value ?? 'none'}</p>
    </div>
  )
}
