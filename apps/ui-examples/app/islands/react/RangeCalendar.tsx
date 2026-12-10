import * as React from 'react'
import { RangeCalendar } from '@hamur/ui-react/range-calendar'
import { play } from './_play'

export default function RangeCalendarExample() {
  const [stay, setStay] = React.useState({ start: '2026-11-10', end: '2026-11-13' })
  return (
    <div className="stack">
      <RangeCalendar.Root
        {...play('Root')}
        className="calendar"
        aria-label="Stay"
        locale="en-US"
        today="2026-11-07"
        defaultValue={{ start: '2026-11-10', end: '2026-11-13' }}
        onValueChange={(next) => setStay(next)}
      >
        <div className="calendar-header">
          <RangeCalendar.PrevButton {...play('PrevButton')} className="calendar-nav">
            ‹
          </RangeCalendar.PrevButton>
          <RangeCalendar.Heading {...play('Heading')} className="calendar-heading" />
          <RangeCalendar.NextButton {...play('NextButton')} className="calendar-nav">
            ›
          </RangeCalendar.NextButton>
        </div>
        <RangeCalendar.Grid {...play('Grid')} className="calendar-grid">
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
      </RangeCalendar.Root>
      <p className="muted">
        Check-in {stay.start}, check-out {stay.end}
      </p>
    </div>
  )
}
