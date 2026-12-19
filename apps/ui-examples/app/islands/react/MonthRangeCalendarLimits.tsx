import * as React from 'react'
import { MonthRangeCalendar } from '@hamur/ui-react/month-range-calendar'
import { play } from './_play'

const isClosed = (month: string) => month.endsWith('-12')

export default function MonthRangeCalendarLimitsExample() {
  const [lease, setLease] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <MonthRangeCalendar.Root
        className="calendar"
        aria-label="Lease"
        aria-describedby="month-range-calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        max="2027-10"
        isMonthUnavailable={isClosed}
        onValueChange={(next) => {
          if (next) setLease(next)
        }}
        {...play('Root')}
      >
        <div className="calendar-header">
          <MonthRangeCalendar.PrevButton {...play('PrevButton')} className="calendar-nav">
            ‹
          </MonthRangeCalendar.PrevButton>
          <MonthRangeCalendar.Heading {...play('Heading')} className="calendar-heading" />
          <MonthRangeCalendar.NextButton {...play('NextButton')} className="calendar-nav">
            ›
          </MonthRangeCalendar.NextButton>
        </div>
        <MonthRangeCalendar.MonthGrid {...play('MonthGrid')} className="calendar-grid">
          {(grid) => (
            <MonthRangeCalendar.GridBody {...play('GridBody')}>
              {grid.rows.map((row, index) => (
                <MonthRangeCalendar.GridRow {...play('GridRow')} key={index}>
                  {row.map((cell) => (
                    <MonthRangeCalendar.Cell
                      {...play('Cell')}
                      key={cell.month}
                      month={cell.month}
                      className="calendar-cell calendar-period-cell"
                    >
                      <MonthRangeCalendar.Month {...play('Month')} className="calendar-period" />
                    </MonthRangeCalendar.Cell>
                  ))}
                </MonthRangeCalendar.GridRow>
              ))}
            </MonthRangeCalendar.GridBody>
          )}
        </MonthRangeCalendar.MonthGrid>
      </MonthRangeCalendar.Root>
      <p id="month-range-calendar-limits-rule" className="muted">
        From November 2026 to October 2027. December is closed.
      </p>
      <p className="muted">Lease: {lease ? `${lease.start} to ${lease.end}` : 'none'}</p>
    </div>
  )
}
