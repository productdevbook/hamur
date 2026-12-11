import { For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'
import { play } from './_play'

export default function CalendarExample() {
  return (
    <Calendar.Root
      class="calendar"
      aria-label="Delivery date"
      locale="en-US"
      today="2026-11-07"
      defaultValue="2026-11-12"
      {...play('Root')}
    >
      <div class="calendar-header">
        <Calendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
          ‹
        </Calendar.PrevButton>
        <Calendar.Heading class="calendar-heading" {...play('Heading')} />
        <Calendar.NextButton class="calendar-nav" {...play('NextButton')}>
          ›
        </Calendar.NextButton>
      </div>
      <Calendar.Grid class="calendar-grid" {...play('Grid')}>
        {(grid) => (
          <>
            <Calendar.GridHeader {...play('GridHeader')}>
              <Calendar.GridRow {...play('GridRow')}>
                <For each={grid.weekdays}>
                  {(weekday) => (
                    <Calendar.HeaderCell
                      weekday={weekday.index}
                      class="calendar-weekday"
                      {...play('HeaderCell')}
                    />
                  )}
                </For>
              </Calendar.GridRow>
            </Calendar.GridHeader>
            <Calendar.GridBody {...play('GridBody')}>
              <For each={grid.weeks}>
                {(week) => (
                  <Calendar.GridRow {...play('GridRow')}>
                    <For each={week}>
                      {(day) => (
                        <Calendar.Cell date={day.date} class="calendar-cell" {...play('Cell')}>
                          <Calendar.Day class="calendar-day" {...play('Day')} />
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
  )
}
