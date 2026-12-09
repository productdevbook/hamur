import { Field } from '@hamur/ui-react/field'
import { MonthCalendar } from '@hamur/ui-react/month-calendar'
import { play } from '../play'

export default function MonthCalendarExample() {
  return (
    <Field.Root name="billing" className="field">
      <Field.Label>Billing month</Field.Label>
      <MonthCalendar.Root
        className="calendar"
        locale="en-US"
        today="2026-11-07"
        min="2026-01"
        max="2027-12"
        defaultValue="2026-11"
        {...play('Root')}
      >
        <div className="calendar-header">
          <MonthCalendar.PrevButton className="calendar-nav" {...play('PrevButton')}>
            ‹
          </MonthCalendar.PrevButton>
          <div className="calendar-caption">
            <MonthCalendar.Heading className="calendar-heading" {...play('Heading')} />
            <MonthCalendar.ViewTrigger className="calendar-view-trigger" {...play('ViewTrigger')}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </MonthCalendar.ViewTrigger>
          </div>
          <MonthCalendar.NextButton className="calendar-nav" {...play('NextButton')}>
            ›
          </MonthCalendar.NextButton>
        </div>
        <MonthCalendar.MonthGrid className="calendar-grid" {...play('MonthGrid')}>
          {(grid) => (
            <MonthCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <MonthCalendar.GridRow key={index} {...play('GridRow')}>
                  {row.map((cell) => (
                    <MonthCalendar.Cell
                      key={cell.month}
                      month={cell.month}
                      className="calendar-cell calendar-period-cell"
                      {...play('Cell')}
                    >
                      <MonthCalendar.Month className="calendar-period" {...play('Month')} />
                    </MonthCalendar.Cell>
                  ))}
                </MonthCalendar.GridRow>
              ))}
            </MonthCalendar.GridBody>
          )}
        </MonthCalendar.MonthGrid>
        <MonthCalendar.YearGrid className="calendar-grid" {...play('YearGrid')}>
          {(grid) => (
            <MonthCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <MonthCalendar.GridRow {...play('GridRow')} key={index}>
                  {row.map((cell) => (
                    <MonthCalendar.Cell
                      {...play('Cell')}
                      key={cell.year}
                      year={cell.year}
                      className="calendar-cell calendar-period-cell"
                    >
                      <MonthCalendar.Year className="calendar-period" {...play('Year')} />
                    </MonthCalendar.Cell>
                  ))}
                </MonthCalendar.GridRow>
              ))}
            </MonthCalendar.GridBody>
          )}
        </MonthCalendar.YearGrid>
      </MonthCalendar.Root>
    </Field.Root>
  )
}
