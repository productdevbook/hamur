import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'

// Saturday and Sunday are booked: they can hold focus but not be chosen.
const isWeekend = (date: string) => {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 || day === 6
}

export default function CalendarLimitsExample() {
  const [value, setValue] = createSignal<string | null>(null)
  return (
    <div class="stack">
      <Calendar.Root
        class="calendar"
        aria-label="Appointment"
        aria-describedby="calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11-03"
        max="2026-12-18"
        isDateUnavailable={isWeekend}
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
      <p id="calendar-limits-rule" class="muted">
        Weekdays from November 3 to December 18. Weekends are booked.
      </p>
      <p class="muted">Appointment: {value() ?? 'none'}</p>
    </div>
  )
}
