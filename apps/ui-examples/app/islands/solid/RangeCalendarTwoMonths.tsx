import { createSignal, For } from 'solid-js'
import { RangeCalendar } from '@hamur/ui-solid/range-calendar'
import { play } from './_play'

export default function RangeCalendarTwoMonthsExample() {
  const [trip, setTrip] = createSignal({ start: '2026-11-26', end: '2026-12-03' })
  return (
    <div class="stack">
      <RangeCalendar.Root
        {...play('Root')}
        class="calendar"
        aria-label="Trip"
        locale="en-US"
        today="2026-11-07"
        visibleMonths={2}
        defaultValue={{ start: '2026-11-26', end: '2026-12-03' }}
        onValueChange={(next) => setTrip(next)}
      >
        <div class="calendar-header">
          <RangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">
            ‹
          </RangeCalendar.PrevButton>
          <RangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">
            ›
          </RangeCalendar.NextButton>
        </div>
        <div class="calendar-months">
          <For each={[0, 1]}>
            {(offset) => (
              <div class="calendar-month">
                <RangeCalendar.Heading
                  {...play('Heading')}
                  offset={offset}
                  class="calendar-heading"
                />
                <RangeCalendar.Grid {...play('Grid')} class="calendar-grid" offset={offset}>
                  {(grid) => (
                    <>
                      <RangeCalendar.GridHeader {...play('GridHeader')}>
                        <RangeCalendar.GridRow {...play('GridRow')}>
                          <For each={grid.weekdays}>
                            {(weekday) => (
                              <RangeCalendar.HeaderCell
                                {...play('HeaderCell')}
                                weekday={weekday.index}
                                class="calendar-weekday"
                              />
                            )}
                          </For>
                        </RangeCalendar.GridRow>
                      </RangeCalendar.GridHeader>
                      <RangeCalendar.GridBody {...play('GridBody')}>
                        <For each={grid.weeks}>
                          {(week) => (
                            <RangeCalendar.GridRow {...play('GridRow')}>
                              <For each={week}>
                                {(day) => (
                                  <RangeCalendar.Cell
                                    {...play('Cell')}
                                    date={day.date}
                                    class="calendar-cell"
                                  >
                                    <RangeCalendar.Day {...play('Day')} class="calendar-day" />
                                  </RangeCalendar.Cell>
                                )}
                              </For>
                            </RangeCalendar.GridRow>
                          )}
                        </For>
                      </RangeCalendar.GridBody>
                    </>
                  )}
                </RangeCalendar.Grid>
              </div>
            )}
          </For>
        </div>
      </RangeCalendar.Root>
      <p class="muted">
        Trip: {trip().start} to {trip().end}
      </p>
    </div>
  )
}
