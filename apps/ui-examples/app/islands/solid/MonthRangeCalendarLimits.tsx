import { createSignal, For } from 'solid-js'
import { MonthRangeCalendar } from '@hamur/ui-solid/month-range-calendar'
import { play } from './_play'

const isClosed = (month: string) => month.endsWith('-12')

export default function MonthRangeCalendarLimitsExample() {
  const [lease, setLease] = createSignal<{ start: string; end: string } | null>(null)
  const label = () => {
    const range = lease()
    return range ? `${range.start} to ${range.end}` : 'none'
  }
  return (
    <div class="stack">
      <MonthRangeCalendar.Root
        class="calendar"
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
        <div class="calendar-header">
          <MonthRangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">
            ‹
          </MonthRangeCalendar.PrevButton>
          <MonthRangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
          <MonthRangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">
            ›
          </MonthRangeCalendar.NextButton>
        </div>
        <MonthRangeCalendar.MonthGrid {...play('MonthGrid')} class="calendar-grid">
          {(grid) => (
            <MonthRangeCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <MonthRangeCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <MonthRangeCalendar.Cell
                          {...play('Cell')}
                          month={cell.month}
                          class="calendar-cell calendar-period-cell"
                        >
                          <MonthRangeCalendar.Month {...play('Month')} class="calendar-period" />
                        </MonthRangeCalendar.Cell>
                      )}
                    </For>
                  </MonthRangeCalendar.GridRow>
                )}
              </For>
            </MonthRangeCalendar.GridBody>
          )}
        </MonthRangeCalendar.MonthGrid>
      </MonthRangeCalendar.Root>
      <p id="month-range-calendar-limits-rule" class="muted">
        From November 2026 to October 2027. December is closed.
      </p>
      <p class="muted">Lease: {label()}</p>
    </div>
  )
}
