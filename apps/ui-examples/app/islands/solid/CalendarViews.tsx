import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'

export default function CalendarViewsExample() {
  const [view, setView] = createSignal('day')
  const [value, setValue] = createSignal<string | null>('2026-11-12')
  return (
    <div class="stack">
      <Calendar.Root
        class="calendar"
        aria-label="Start date"
        locale="en-US"
        today="2026-11-07"
        defaultValue="2026-11-12"
        onValueChange={(next) => setValue(next)}
        onViewChange={(next) => setView(next)}
      >
        <div class="calendar-header">
          <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
          <div class="calendar-caption">
            <Calendar.Heading class="calendar-heading" />
            <Calendar.ViewTrigger class="calendar-view-trigger">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </Calendar.ViewTrigger>
          </div>
          <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
        </div>
        <Calendar.Grid class="calendar-grid">
          {(grid) => (
            <>
              <Calendar.GridHeader>
                <Calendar.GridRow>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
                    )}
                  </For>
                </Calendar.GridRow>
              </Calendar.GridHeader>
              <Calendar.GridBody>
                <For each={grid.weeks}>
                  {(week) => (
                    <Calendar.GridRow>
                      <For each={week}>
                        {(day) => (
                          <Calendar.Cell date={day.date} class="calendar-cell">
                            <Calendar.Day class="calendar-day" />
                          </Calendar.Cell>
                        )}
                      </For>
                    </Calendar.GridRow>
                  )}
                </For>
              </Calendar.GridBody>
            </>
          )}
        </Calendar.Grid>
        <Calendar.MonthGrid class="calendar-grid">
          {(grid) => (
            <Calendar.GridBody>
              <For each={grid.rows}>
                {(row) => (
                  <Calendar.GridRow>
                    <For each={row}>
                      {(cell) => (
                        <Calendar.Cell
                          month={cell.month}
                          class="calendar-cell calendar-period-cell"
                        >
                          <Calendar.Month class="calendar-period" />
                        </Calendar.Cell>
                      )}
                    </For>
                  </Calendar.GridRow>
                )}
              </For>
            </Calendar.GridBody>
          )}
        </Calendar.MonthGrid>
        <Calendar.YearGrid class="calendar-grid">
          {(grid) => (
            <Calendar.GridBody>
              <For each={grid.rows}>
                {(row) => (
                  <Calendar.GridRow>
                    <For each={row}>
                      {(cell) => (
                        <Calendar.Cell year={cell.year} class="calendar-cell calendar-period-cell">
                          <Calendar.Year class="calendar-period" />
                        </Calendar.Cell>
                      )}
                    </For>
                  </Calendar.GridRow>
                )}
              </For>
            </Calendar.GridBody>
          )}
        </Calendar.YearGrid>
      </Calendar.Root>
      <p class="muted">
        View: {view()}. Date: {value() ?? 'none'}
      </p>
    </div>
  )
}
