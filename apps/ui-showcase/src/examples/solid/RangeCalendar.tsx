import { createSignal, For } from 'solid-js'
import { RangeCalendar } from '@hamur/ui-solid/range-calendar'
import { play } from '../play'

export default function RangeCalendarExample() {
  const [stay, setStay] = createSignal({ start: '2026-11-10', end: '2026-11-13' })
  return (
    <div class="stack">
      <RangeCalendar.Root
        {...play('Root')}
        class="calendar"
        aria-label="Stay"
        locale="en-US"
        today="2026-11-07"
        defaultValue={{ start: '2026-11-10', end: '2026-11-13' }}
        onValueChange={(next) => setStay(next)}
      >
        <div class="calendar-header">
          <RangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">
            ‹
          </RangeCalendar.PrevButton>
          <RangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
          <RangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">
            ›
          </RangeCalendar.NextButton>
        </div>
        <RangeCalendar.Grid {...play('Grid')} class="calendar-grid">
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
      </RangeCalendar.Root>
      <p class="muted">
        Check-in {stay().start}, check-out {stay().end}
      </p>
    </div>
  )
}
