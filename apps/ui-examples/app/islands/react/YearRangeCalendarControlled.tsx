import type { YearRange } from '@hamur/ui-core'
import * as React from 'react'
import { YearRangeCalendar } from '@hamur/ui-react/year-range-calendar'
import { play } from './_play'

export default function YearRangeCalendarControlledExample() {
  const [years, setYears] = React.useState<YearRange | null>({
    start: '2021',
    end: '2024',
  })
  return (
    <div className="stack">
      <div className="button-row">
        <button
          className="button"
          type="button"
          onClick={() => setYears({ start: '2020', end: '2023' })}
        >
          2020 to 2023
        </button>
        <button
          className="button"
          type="button"
          onClick={() => setYears({ start: '2024', end: '2026' })}
        >
          2024 to 2026
        </button>
        <button className="button" type="button" onClick={() => setYears(null)}>
          Clear
        </button>
      </div>
      <YearRangeCalendar.Root
        className="calendar"
        aria-label="Model years"
        locale="en-US"
        today="2026-11-07"
        value={years}
        onValueChange={(next) => {
          if (next) setYears(next)
        }}
        {...play('Root')}
      >
        <div className="calendar-header">
          <YearRangeCalendar.PrevButton {...play('PrevButton')} className="calendar-nav">
            ‹
          </YearRangeCalendar.PrevButton>
          <YearRangeCalendar.Heading {...play('Heading')} className="calendar-heading" />
          <YearRangeCalendar.NextButton {...play('NextButton')} className="calendar-nav">
            ›
          </YearRangeCalendar.NextButton>
        </div>
        <YearRangeCalendar.YearGrid {...play('YearGrid')} className="calendar-grid">
          {(grid) => (
            <YearRangeCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <YearRangeCalendar.GridRow {...play('GridRow')} key={index}>
                  {row.map((cell) => (
                    <YearRangeCalendar.Cell
                      {...play('Cell')}
                      key={cell.year}
                      year={cell.year}
                      className="calendar-cell calendar-period-cell"
                    >
                      <YearRangeCalendar.Year {...play('Year')} className="calendar-period" />
                    </YearRangeCalendar.Cell>
                  ))}
                </YearRangeCalendar.GridRow>
              ))}
            </YearRangeCalendar.GridBody>
          )}
        </YearRangeCalendar.YearGrid>
      </YearRangeCalendar.Root>
      <p className="muted">Model years: {years ? `${years.start} to ${years.end}` : 'none'}</p>
    </div>
  )
}
