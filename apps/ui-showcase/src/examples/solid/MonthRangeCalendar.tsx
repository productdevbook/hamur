import { createSignal, For } from 'solid-js'
import { MonthRangeCalendar } from '@hamur/ui-solid/month-range-calendar'
import { play } from '../play'

export default function MonthRangeCalendarExample() {
  const [lease, setLease] = createSignal({ start: '2026-03', end: '2026-06' })
  return (
    <div class="stack">
      <MonthRangeCalendar.Root
        class="calendar"
        aria-label="Lease"
        locale="en-US"
        today="2026-11-07"
        defaultValue={{ start: '2026-03', end: '2026-06' }}
        onValueChange={(next) => {
          if (next) setLease(next)
        }}
        {...play('Root')}
      >
        <div class="calendar-header">
          <MonthRangeCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
            ‹
          </MonthRangeCalendar.PrevButton>
          <MonthRangeCalendar.Heading class="calendar-heading" {...play('Heading')} />
          <MonthRangeCalendar.NextButton class="calendar-nav" {...play('NextButton')}>
            ›
          </MonthRangeCalendar.NextButton>
        </div>
        <MonthRangeCalendar.MonthGrid class="calendar-grid" {...play('MonthGrid')}>
          {(grid) => (
            <MonthRangeCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <MonthRangeCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <MonthRangeCalendar.Cell
                          month={cell.month}
                          class="calendar-cell calendar-period-cell"
                          {...play('Cell')}
                        >
                          <MonthRangeCalendar.Month class="calendar-period" {...play('Month')} />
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
      <p class="muted">
        Lease: {lease().start} to {lease().end}
      </p>
    </div>
  )
}
