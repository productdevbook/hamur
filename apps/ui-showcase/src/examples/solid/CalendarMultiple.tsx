import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'

export default function CalendarMultipleExample() {
  const [value, setValue] = createSignal<string[]>(['2026-11-10', '2026-11-12'])
  return (
    <div class="stack">
      <Calendar.Root
        class="calendar"
        aria-label="Workout days"
        locale="en-US"
        today="2026-11-07"
        multiple
        maxSelected={5}
        defaultValue={['2026-11-10', '2026-11-12']}
        onValueChange={(next) => setValue(next)}
      >
        <div class="calendar-header">
          <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
          <Calendar.Heading class="calendar-heading" />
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
      </Calendar.Root>
      <p class="muted">
        Selected ({value().length} of 5): {value().join(', ') || 'none'}
      </p>
    </div>
  )
}
