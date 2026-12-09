import * as React from 'react'
import { MonthRangeCalendar } from '@hamur/ui-react/month-range-calendar'
import { play } from '../play'

export default function MonthRangeCalendarExample() {
  const [lease, setLease] = React.useState({ start: '2026-03', end: '2026-06' })
  return (
    <div className="stack">
      <MonthRangeCalendar.Root
        className="calendar"
        aria-label="Lease"
        locale="en-US"
        today="2026-11-07"
        defaultValue={{ start: '2026-03', end: '2026-06' }}
        onValueChange={(next) => {
          if (next) setLease(next)
        }}
        {...play('Root')}
      >
        <div className="calendar-header">
          <MonthRangeCalendar.PrevButton className="calendar-nav" {...play('PrevButton')}>
            ‹
          </MonthRangeCalendar.PrevButton>
          <MonthRangeCalendar.Heading className="calendar-heading" {...play('Heading')} />
          <MonthRangeCalendar.NextButton className="calendar-nav" {...play('NextButton')}>
            ›
          </MonthRangeCalendar.NextButton>
        </div>
        <MonthRangeCalendar.MonthGrid className="calendar-grid" {...play('MonthGrid')}>
          {(grid) => (
            <MonthRangeCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <MonthRangeCalendar.GridRow key={index} {...play('GridRow')}>
                  {row.map((cell) => (
                    <MonthRangeCalendar.Cell
                      key={cell.month}
                      month={cell.month}
                      className="calendar-cell calendar-period-cell"
                      {...play('Cell')}
                    >
                      <MonthRangeCalendar.Month className="calendar-period" {...play('Month')} />
                    </MonthRangeCalendar.Cell>
                  ))}
                </MonthRangeCalendar.GridRow>
              ))}
            </MonthRangeCalendar.GridBody>
          )}
        </MonthRangeCalendar.MonthGrid>
      </MonthRangeCalendar.Root>
      <p className="muted">
        Lease: {lease.start} to {lease.end}
      </p>
    </div>
  )
}
