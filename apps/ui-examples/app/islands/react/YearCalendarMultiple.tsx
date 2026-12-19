import * as React from 'react'
import { YearCalendar } from '@hamur/ui-react/year-calendar'
import { play } from './_play'

export default function YearCalendarMultipleExample() {
  const [years, setYears] = React.useState<string[]>(['2022', '2024'])
  return (
    <div className="stack">
      <YearCalendar.Root
        className="calendar"
        aria-label="Publication years"
        locale="en-US"
        today="2026-11-07"
        multiple
        maxSelected={3}
        defaultValue={['2022', '2024']}
        onValueChange={(next) => setYears(next)}
        {...play('Root')}
      >
        <div className="calendar-header">
          <YearCalendar.PrevButton {...play('PrevButton')} className="calendar-nav">
            ‹
          </YearCalendar.PrevButton>
          <YearCalendar.Heading {...play('Heading')} className="calendar-heading" />
          <YearCalendar.NextButton {...play('NextButton')} className="calendar-nav">
            ›
          </YearCalendar.NextButton>
        </div>
        <YearCalendar.YearGrid {...play('YearGrid')} className="calendar-grid">
          {(grid) => (
            <YearCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <YearCalendar.GridRow {...play('GridRow')} key={index}>
                  {row.map((cell) => (
                    <YearCalendar.Cell
                      {...play('Cell')}
                      key={cell.year}
                      year={cell.year}
                      className="calendar-cell calendar-period-cell"
                    >
                      <YearCalendar.Year {...play('Year')} className="calendar-period" />
                    </YearCalendar.Cell>
                  ))}
                </YearCalendar.GridRow>
              ))}
            </YearCalendar.GridBody>
          )}
        </YearCalendar.YearGrid>
      </YearCalendar.Root>
      <p className="muted">
        Selected ({years.length} of 3): {years.join(', ') || 'none'}
      </p>
    </div>
  )
}
