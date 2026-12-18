import * as React from 'react'
import { RangeCalendar } from '@hamur/ui-react/range-calendar'
import { play } from './_play'

const booked = ['2026-11-17', '2026-11-18']

function isBlocked(date: string, anchor: string | null) {
  if (booked.includes(date)) return true
  if (anchor === null) return false
  const [from, to] = anchor < date ? [anchor, date] : [date, anchor]
  return booked.some((night) => night > from && night < to)
}

export default function RangeCalendarUnavailableExample() {
  const [stay, setStay] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <RangeCalendar.Root
        {...play('Root')}
        className="calendar"
        aria-label="Stay"
        aria-describedby="range-calendar-unavailable-rule"
        locale="en-US"
        today="2026-11-07"
        isDateUnavailable={isBlocked}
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
      <p id="range-calendar-unavailable-rule" className="muted">
        November 17 and 18 are booked. A stay cannot cross them.
      </p>
      <p className="muted">Stay: {stay ? `${stay.start} to ${stay.end}` : 'none'}</p>
    </div>
  )
}
