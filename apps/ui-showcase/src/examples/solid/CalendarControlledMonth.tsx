import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'

// A month as the calendar takes it: `YYYY-MM`.
type Month = `${number}-${number}`

export default function CalendarControlledMonthExample() {
  const [month, setMonth] = createSignal<Month>('2026-11')
  const [reason, setReason] = createSignal('none')
  return (
    <div class="stack">
      <div class="button-row">
        <button class="button" type="button" onClick={() => setMonth('2026-11')}>
          This month
        </button>
        <button class="button" type="button" onClick={() => setMonth('2027-03')}>
          March 2027
        </button>
      </div>
      <Calendar.Root
        class="calendar"
        aria-label="Date"
        locale="en-US"
        today="2026-11-07"
        visibleMonth={month()}
        onVisibleMonthChange={(next, details) => {
          setMonth(next)
          setReason(details.reason)
        }}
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
        Month: {month()}. Last reason: {reason()}
      </p>
    </div>
  )
}
