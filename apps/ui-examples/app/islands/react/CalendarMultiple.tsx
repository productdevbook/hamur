import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'

export default function CalendarMultipleExample() {
  const [value, setValue] = React.useState<string[]>(['2026-11-10', '2026-11-12'])
  return (
    <div className="stack">
      <Calendar.Root
        className="calendar"
        aria-label="Workout days"
        locale="en-US"
        today="2026-11-07"
        multiple
        maxSelected={5}
        defaultValue={['2026-11-10', '2026-11-12']}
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
      <p className="muted">
        Selected ({value.length} of 5): {value.join(', ') || 'none'}
      </p>
    </div>
  )
}
