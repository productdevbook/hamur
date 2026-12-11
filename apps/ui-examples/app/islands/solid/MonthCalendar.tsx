import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { MonthCalendar } from '@hamur/ui-solid/month-calendar'
import { play } from './_play'

export default function MonthCalendarExample() {
  return (
    <Field.Root name="billing" class="field">
      <Field.Label>Billing month</Field.Label>
      <MonthCalendar.Root
        class="calendar"
        locale="en-US"
        today="2026-11-07"
        min="2026-01"
        max="2027-12"
        defaultValue="2026-11"
        {...play('Root')}
      >
        <div class="calendar-header">
          <MonthCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
            ‹
          </MonthCalendar.PrevButton>
          <div class="calendar-caption">
            <MonthCalendar.Heading class="calendar-heading" {...play('Heading')} />
            <MonthCalendar.ViewTrigger class="calendar-view-trigger" {...play('ViewTrigger')}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </MonthCalendar.ViewTrigger>
          </div>
          <MonthCalendar.NextButton class="calendar-nav" {...play('NextButton')}>
            ›
          </MonthCalendar.NextButton>
        </div>
        <MonthCalendar.MonthGrid class="calendar-grid" {...play('MonthGrid')}>
          {(grid) => (
            <MonthCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <MonthCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <MonthCalendar.Cell
                          month={cell.month}
                          class="calendar-cell calendar-period-cell"
                          {...play('Cell')}
                        >
                          <MonthCalendar.Month class="calendar-period" {...play('Month')} />
                        </MonthCalendar.Cell>
                      )}
                    </For>
                  </MonthCalendar.GridRow>
                )}
              </For>
            </MonthCalendar.GridBody>
          )}
        </MonthCalendar.MonthGrid>
        <MonthCalendar.YearGrid {...play('YearGrid')} class="calendar-grid">
          {(grid) => (
            <MonthCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <MonthCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <MonthCalendar.Cell
                          {...play('Cell')}
                          year={cell.year}
                          class="calendar-cell calendar-period-cell"
                        >
                          <MonthCalendar.Year {...play('Year')} class="calendar-period" />
                        </MonthCalendar.Cell>
                      )}
                    </For>
                  </MonthCalendar.GridRow>
                )}
              </For>
            </MonthCalendar.GridBody>
          )}
        </MonthCalendar.YearGrid>
      </MonthCalendar.Root>
    </Field.Root>
  )
}
