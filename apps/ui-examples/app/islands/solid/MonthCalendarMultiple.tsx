import { createSignal, For } from 'solid-js'
import { MonthCalendar } from '@hamur/ui-solid/month-calendar'

export default function MonthCalendarMultipleExample() {
  const [value, setValue] = createSignal<string[]>(['2026-03', '2026-06'])
  return (
    <div class="stack">
      <MonthCalendar.Root
        class="calendar"
        aria-label="Payout months"
        locale="en-US"
        today="2026-11-07"
        multiple
        maxSelected={4}
        defaultValue={['2026-03', '2026-06']}
        onValueChange={(next) => setValue(next)}
      >
        <div class="calendar-header">
          <MonthCalendar.PrevButton class="calendar-nav">‹</MonthCalendar.PrevButton>
          <MonthCalendar.Heading class="calendar-heading" />
          <MonthCalendar.NextButton class="calendar-nav">›</MonthCalendar.NextButton>
        </div>
        <MonthCalendar.MonthGrid class="calendar-grid">
          {(grid) => (
            <MonthCalendar.GridBody>
              <For each={grid.rows}>
                {(row) => (
                  <MonthCalendar.GridRow>
                    <For each={row}>
                      {(cell) => (
                        <MonthCalendar.Cell
                          month={cell.month}
                          class="calendar-cell calendar-period-cell"
                        >
                          <MonthCalendar.Month class="calendar-period" />
                        </MonthCalendar.Cell>
                      )}
                    </For>
                  </MonthCalendar.GridRow>
                )}
              </For>
            </MonthCalendar.GridBody>
          )}
        </MonthCalendar.MonthGrid>
      </MonthCalendar.Root>
      <p class="muted">
        Selected ({value().length} of 4): {value().join(', ') || 'none'}
      </p>
    </div>
  )
}
