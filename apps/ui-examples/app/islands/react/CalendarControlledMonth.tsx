import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'

// A month as the calendar takes it: `YYYY-MM`.
type Month = `${number}-${number}`

export default function CalendarControlledMonthExample() {
  const [month, setMonth] = React.useState<Month>('2026-11')
  const [reason, setReason] = React.useState('none')
  return (
    <div className="stack">
      <div className="button-row">
        <button className="button" type="button" onClick={() => setMonth('2026-11')}>
          This month
        </button>
        <button className="button" type="button" onClick={() => setMonth('2027-03')}>
          March 2027
        </button>
      </div>
      <Calendar.Root
        className="calendar"
        aria-label="Date"
        locale="en-US"
        today="2026-11-07"
        visibleMonth={month}
        onVisibleMonthChange={(next, details) => {
          setMonth(next)
          setReason(details.reason)
        }}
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
      <p className="muted">
        Month: {month}. Last reason: {reason}
      </p>
    </div>
  )
}
