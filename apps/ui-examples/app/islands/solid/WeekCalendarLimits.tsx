import { createSignal, For } from 'solid-js'
import { WeekCalendar } from '@hamur/ui-solid/week-calendar'

const isBooked = (week: { start: string }) => week.start === '2026-11-22'

export default function WeekCalendarLimitsExample() {
  const [value, setValue] = createSignal<string | null>(null)
  return (
    <div class="stack">
      <WeekCalendar.Root
        class="calendar"
        aria-label="Sprint"
        aria-describedby="week-calendar-limits-rule"
        locale="en-US"
        today="2026-11-11"
        min="2026-11-08"
        max="2026-12-13"
        isWeekUnavailable={isBooked}
        onValueChange={(next) => setValue(next)}
      >
        <div class="calendar-header">
          <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
          <WeekCalendar.Heading class="calendar-heading" />
          <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
        </div>
        <WeekCalendar.Grid class="calendar-grid week-calendar-grid">
          {(grid) => (
            <>
              <WeekCalendar.GridHeader>
                <WeekCalendar.GridRow>
                  <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday">
                    Wk
                  </WeekCalendar.WeekNumberHeaderCell>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <WeekCalendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
                    )}
                  </For>
                </WeekCalendar.GridRow>
              </WeekCalendar.GridHeader>
              <WeekCalendar.GridBody>
                <For each={grid.weeks}>
                  {(entry) => (
                    <WeekCalendar.Row value={entry.week.start} class="week-calendar-row">
                      <WeekCalendar.WeekNumber class="week-calendar-number" />
                      <For each={entry.days}>
                        {(day) => (
                          <WeekCalendar.Cell date={day.date} class="week-calendar-cell">
                            <WeekCalendar.Day class="calendar-day" />
                          </WeekCalendar.Cell>
                        )}
                      </For>
                    </WeekCalendar.Row>
                  )}
                </For>
              </WeekCalendar.GridBody>
            </>
          )}
        </WeekCalendar.Grid>
      </WeekCalendar.Root>
      <p id="week-calendar-limits-rule" class="muted">
        Weeks from November 8 to December 13. The week of November 22 is booked.
      </p>
      <p class="muted">Sprint: {value() ?? 'none'}</p>
    </div>
  )
}
