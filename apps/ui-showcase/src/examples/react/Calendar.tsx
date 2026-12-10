import { Calendar } from '@hamur/ui-react/calendar'
import { play } from '../play'

export default function CalendarExample() {
  return (
    <Calendar.Root
      className="calendar"
      aria-label="Delivery date"
      locale="en-US"
      today="2026-11-07"
      defaultValue="2026-11-12"
      {...play('Root')}
    >
      <div className="calendar-header">
        <Calendar.PrevButton className="calendar-nav" {...play('PrevButton')}>
          ‹
        </Calendar.PrevButton>
        <Calendar.Heading className="calendar-heading" {...play('Heading')} />
        <Calendar.NextButton className="calendar-nav" {...play('NextButton')}>
          ›
        </Calendar.NextButton>
      </div>
      <Calendar.Grid className="calendar-grid" {...play('Grid')}>
        {(grid) => (
          <>
            <Calendar.GridHeader {...play('GridHeader')}>
              <Calendar.GridRow {...play('GridRow')}>
                {grid.weekdays.map((weekday) => (
                  <Calendar.HeaderCell
                    key={weekday.index}
                    weekday={weekday.index}
                    className="calendar-weekday"
                    {...play('HeaderCell')}
                  />
                ))}
              </Calendar.GridRow>
            </Calendar.GridHeader>
            <Calendar.GridBody {...play('GridBody')}>
              {grid.weeks.map((week, index) => (
                <Calendar.GridRow key={index} {...play('GridRow')}>
                  {week.map((day) => (
                    <Calendar.Cell
                      key={day.date}
                      date={day.date}
                      className="calendar-cell"
                      {...play('Cell')}
                    >
                      <Calendar.Day className="calendar-day" {...play('Day')} />
                    </Calendar.Cell>
                  ))}
                </Calendar.GridRow>
              ))}
            </Calendar.GridBody>
          </>
        )}
      </Calendar.Grid>
    </Calendar.Root>
  )
}
