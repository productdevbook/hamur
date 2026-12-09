import { For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'

export default function CalendarTwoMonthsExample() {
  return (
    <Calendar.Root
      class="calendar"
      aria-label="Departure"
      locale="en-US"
      today="2026-11-07"
      visibleMonths={2}
      defaultValue="2026-11-20"
    >
      <div class="calendar-header">
        <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
        <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
      </div>
      <div class="calendar-months">
        <For each={[0, 1]}>
          {(offset) => (
            <div class="calendar-month">
              <Calendar.Heading offset={offset} class="calendar-heading" />
              <Calendar.Grid offset={offset} class="calendar-grid">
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
            </div>
          )}
        </For>
      </div>
    </Calendar.Root>
  )
}
