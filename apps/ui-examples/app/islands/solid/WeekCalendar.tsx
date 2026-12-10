import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { WeekCalendar } from '@hamur/ui-solid/week-calendar'
import { play } from './_play'

export default function WeekCalendarExample() {
  return (
    <Field.Root class="field">
      <Field.Label class="calendar-label">Reporting week</Field.Label>
      <WeekCalendar.Root
        class="calendar"
        locale="en-US"
        today="2026-11-11"
        defaultValue="2026-11-11"
        {...play('Root')}
      >
        <div class="calendar-header">
          <WeekCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
            ‹
          </WeekCalendar.PrevButton>
          <WeekCalendar.Heading class="calendar-heading" {...play('Heading')} />
          <WeekCalendar.NextButton class="calendar-nav" {...play('NextButton')}>
            ›
          </WeekCalendar.NextButton>
        </div>
        <WeekCalendar.Grid class="calendar-grid week-calendar-grid" {...play('Grid')}>
          {(grid) => (
            <>
              <WeekCalendar.GridHeader {...play('GridHeader')}>
                <WeekCalendar.GridRow {...play('GridRow')}>
                  <WeekCalendar.WeekNumberHeaderCell
                    class="calendar-weekday"
                    {...play('WeekNumberHeaderCell')}
                  >
                    Wk
                  </WeekCalendar.WeekNumberHeaderCell>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <WeekCalendar.HeaderCell
                        weekday={weekday.index}
                        class="calendar-weekday"
                        {...play('HeaderCell')}
                      />
                    )}
                  </For>
                </WeekCalendar.GridRow>
              </WeekCalendar.GridHeader>
              <WeekCalendar.GridBody {...play('GridBody')}>
                <For each={grid.weeks}>
                  {(entry) => (
                    <WeekCalendar.Row
                      value={entry.week.start}
                      class="week-calendar-row"
                      {...play('Row')}
                    >
                      <WeekCalendar.WeekNumber
                        class="week-calendar-number"
                        {...play('WeekNumber')}
                      />
                      <For each={entry.days}>
                        {(day) => (
                          <WeekCalendar.Cell
                            date={day.date}
                            class="week-calendar-cell"
                            {...play('Cell')}
                          >
                            <WeekCalendar.Day class="calendar-day" {...play('Day')} />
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
    </Field.Root>
  )
}
