import * as React from 'react'
import { YearRangeCalendar } from '@hamur/ui-react/year-range-calendar'
import { play } from '../play'

export default function YearRangeCalendarExample() {
  const [years, setYears] = React.useState({ start: '2021', end: '2024' })
  return (
    <div className="stack">
      <YearRangeCalendar.Root
        className="calendar"
        aria-label="Model years"
        locale="en-US"
        today="2026-11-07"
        defaultValue={{ start: '2021', end: '2024' }}
        onValueChange={(next) => {
          if (next) setYears(next)
        }}
        {...play('Root')}
      >
        <div className="calendar-header">
          <YearRangeCalendar.PrevButton className="calendar-nav" {...play('PrevButton')}>
            ‹
          </YearRangeCalendar.PrevButton>
          <YearRangeCalendar.Heading className="calendar-heading" {...play('Heading')} />
          <YearRangeCalendar.NextButton className="calendar-nav" {...play('NextButton')}>
            ›
          </YearRangeCalendar.NextButton>
        </div>
        <YearRangeCalendar.YearGrid className="calendar-grid" {...play('YearGrid')}>
          {(grid) => (
            <YearRangeCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <YearRangeCalendar.GridRow key={index} {...play('GridRow')}>
                  {row.map((cell) => (
                    <YearRangeCalendar.Cell
                      key={cell.year}
                      year={cell.year}
                      className="calendar-cell calendar-period-cell"
                      {...play('Cell')}
                    >
                      <YearRangeCalendar.Year className="calendar-period" {...play('Year')} />
                    </YearRangeCalendar.Cell>
                  ))}
                </YearRangeCalendar.GridRow>
              ))}
            </YearRangeCalendar.GridBody>
          )}
        </YearRangeCalendar.YearGrid>
      </YearRangeCalendar.Root>
      <p className="muted">
        Model years: {years.start} to {years.end}
      </p>
    </div>
  )
}
