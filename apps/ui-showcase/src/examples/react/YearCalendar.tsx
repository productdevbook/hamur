import { Field } from '@hamur/ui-react/field'
import { YearCalendar } from '@hamur/ui-react/year-calendar'
import { play } from '../play'

export default function YearCalendarExample() {
  return (
    <Field.Root name="graduation" className="field">
      <Field.Label>Graduation year</Field.Label>
      <YearCalendar.Root
        className="calendar"
        locale="en-US"
        today="2026-11-07"
        max="2026"
        {...play('Root')}
      >
        <div className="calendar-header">
          <YearCalendar.PrevButton className="calendar-nav" {...play('PrevButton')}>
            ‹
          </YearCalendar.PrevButton>
          <YearCalendar.Heading className="calendar-heading" {...play('Heading')} />
          <YearCalendar.NextButton className="calendar-nav" {...play('NextButton')}>
            ›
          </YearCalendar.NextButton>
        </div>
        <YearCalendar.YearGrid className="calendar-grid" {...play('YearGrid')}>
          {(grid) => (
            <YearCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <YearCalendar.GridRow key={index} {...play('GridRow')}>
                  {row.map((cell) => (
                    <YearCalendar.Cell
                      key={cell.year}
                      year={cell.year}
                      className="calendar-cell calendar-period-cell"
                      {...play('Cell')}
                    >
                      <YearCalendar.Year className="calendar-period" {...play('Year')} />
                    </YearCalendar.Cell>
                  ))}
                </YearCalendar.GridRow>
              ))}
            </YearCalendar.GridBody>
          )}
        </YearCalendar.YearGrid>
      </YearCalendar.Root>
    </Field.Root>
  )
}
