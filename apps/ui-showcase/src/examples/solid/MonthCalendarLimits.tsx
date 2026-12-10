import { createSignal, For } from 'solid-js'
import { MonthCalendar } from '@hamur/ui-solid/month-calendar'

const isSummerBreak = (month: string) => month.endsWith('-07') || month.endsWith('-08')

export default function MonthCalendarLimitsExample() {
  const [value, setValue] = createSignal<string | null>(null)
  return (
    <div class="stack">
      <MonthCalendar.Root
        class="calendar"
        aria-label="Course start"
        aria-describedby="month-calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        max="2027-10"
        isMonthUnavailable={isSummerBreak}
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
      <p id="month-calendar-limits-rule" class="muted">
        From November 2026 to October 2027. No course starts in July or August.
      </p>
      <p class="muted">Start: {value() ?? 'none'}</p>
    </div>
  )
}
