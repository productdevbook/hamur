import { Calendar } from '@hamur/ui-react/calendar'

export default function CalendarTwoMonthsExample() {
  return (
    <Calendar.Root
      className="calendar"
      aria-label="Departure"
      locale="en-US"
      today="2026-11-07"
      visibleMonths={2}
      defaultValue="2026-11-20"
    >
      <div className="calendar-header">
        <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
        <Calendar.NextButton className="calendar-nav">›</Calendar.NextButton>
      </div>
      <div className="calendar-months">
        {[0, 1].map((offset) => (
          <div key={offset} className="calendar-month">
            <Calendar.Heading offset={offset} className="calendar-heading" />
            <Calendar.Grid offset={offset} className="calendar-grid">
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
          </div>
        ))}
      </div>
    </Calendar.Root>
  )
}
