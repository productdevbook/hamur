import * as React from 'react'
import { RangeCalendar } from '@hamur/ui-react/range-calendar'
import { play } from './_play'

export default function RangeCalendarTwoMonthsExample() {
  const [trip, setTrip] = React.useState({ start: '2026-11-26', end: '2026-12-03' })
  return (
    <div className="stack">
      <RangeCalendar.Root
        {...play('Root')}
        className="calendar"
        aria-label="Trip"
        locale="en-US"
        today="2026-11-07"
        visibleMonths={2}
        defaultValue={{ start: '2026-11-26', end: '2026-12-03' }}
        onValueChange={(next) => setTrip(next)}
      >
        <div className="calendar-header">
          <RangeCalendar.PrevButton {...play('PrevButton')} className="calendar-nav">
            ‹
          </RangeCalendar.PrevButton>
          <RangeCalendar.NextButton {...play('NextButton')} className="calendar-nav">
            ›
          </RangeCalendar.NextButton>
        </div>
        <div className="calendar-months">
          {[0, 1].map((offset) => (
            <div key={offset} className="calendar-month">
              <RangeCalendar.Heading
                {...play('Heading')}
                offset={offset}
                className="calendar-heading"
              />
              <RangeCalendar.Grid {...play('Grid')} className="calendar-grid" offset={offset}>
                {(grid) => (
                  <>
                    <RangeCalendar.GridHeader {...play('GridHeader')}>
                      <RangeCalendar.GridRow {...play('GridRow')}>
                        {grid.weekdays.map((weekday) => (
                          <RangeCalendar.HeaderCell
                            {...play('HeaderCell')}
                            key={weekday.index}
                            weekday={weekday.index}
                            className="calendar-weekday"
                          />
                        ))}
                      </RangeCalendar.GridRow>
                    </RangeCalendar.GridHeader>
                    <RangeCalendar.GridBody {...play('GridBody')}>
                      {grid.weeks.map((week, index) => (
                        <RangeCalendar.GridRow {...play('GridRow')} key={index}>
                          {week.map((day) => (
                            <RangeCalendar.Cell
                              {...play('Cell')}
                              key={day.date}
                              date={day.date}
                              className="calendar-cell"
                            >
                              <RangeCalendar.Day {...play('Day')} className="calendar-day" />
                            </RangeCalendar.Cell>
                          ))}
                        </RangeCalendar.GridRow>
                      ))}
                    </RangeCalendar.GridBody>
                  </>
                )}
              </RangeCalendar.Grid>
            </div>
          ))}
        </div>
      </RangeCalendar.Root>
      <p className="muted">
        Trip: {trip.start} to {trip.end}
      </p>
    </div>
  )
}
