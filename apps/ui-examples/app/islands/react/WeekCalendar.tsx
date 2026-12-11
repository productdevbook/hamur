import { Field } from '@hamur/ui-react/field'
import { WeekCalendar } from '@hamur/ui-react/week-calendar'
import { play } from './_play'

export default function WeekCalendarExample() {
  return (
    <Field.Root className="field">
      <Field.Label className="calendar-label">Reporting week</Field.Label>
      <WeekCalendar.Root
        className="calendar"
        locale="en-US"
        today="2026-11-11"
        defaultValue="2026-11-11"
        {...play('Root')}
      >
        <div className="calendar-header">
          <WeekCalendar.PrevButton className="calendar-nav" {...play('PrevButton')}>
            ‹
          </WeekCalendar.PrevButton>
          <WeekCalendar.Heading className="calendar-heading" {...play('Heading')} />
          <WeekCalendar.NextButton className="calendar-nav" {...play('NextButton')}>
            ›
          </WeekCalendar.NextButton>
        </div>
        <WeekCalendar.Grid className="calendar-grid week-calendar-grid" {...play('Grid')}>
          {(grid) => (
            <>
              <WeekCalendar.GridHeader {...play('GridHeader')}>
                <WeekCalendar.GridRow {...play('GridRow')}>
                  <WeekCalendar.WeekNumberHeaderCell
                    className="calendar-weekday"
                    {...play('WeekNumberHeaderCell')}
                  >
                    Wk
                  </WeekCalendar.WeekNumberHeaderCell>
                  {grid.weekdays.map((weekday) => (
                    <WeekCalendar.HeaderCell
                      key={weekday.index}
                      weekday={weekday.index}
                      className="calendar-weekday"
                      {...play('HeaderCell')}
                    />
                  ))}
                </WeekCalendar.GridRow>
              </WeekCalendar.GridHeader>
              <WeekCalendar.GridBody {...play('GridBody')}>
                {grid.weeks.map(({ week, days }) => (
                  <WeekCalendar.Row
                    key={week.start}
                    value={week.start}
                    className="week-calendar-row"
                    {...play('Row')}
                  >
                    <WeekCalendar.WeekNumber
                      className="week-calendar-number"
                      {...play('WeekNumber')}
                    />
                    {days.map((day) => (
                      <WeekCalendar.Cell
                        key={day.date}
                        date={day.date}
                        className="week-calendar-cell"
                        {...play('Cell')}
                      >
                        <WeekCalendar.Day className="calendar-day" {...play('Day')} />
                      </WeekCalendar.Cell>
                    ))}
                  </WeekCalendar.Row>
                ))}
              </WeekCalendar.GridBody>
            </>
          )}
        </WeekCalendar.Grid>
      </WeekCalendar.Root>
    </Field.Root>
  )
}
