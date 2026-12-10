import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { YearCalendar } from '@hamur/ui-solid/year-calendar'
import { play } from './_play'

export default function YearCalendarExample() {
  return (
    <Field.Root name="graduation" class="field">
      <Field.Label>Graduation year</Field.Label>
      <YearCalendar.Root
        class="calendar"
        locale="en-US"
        today="2026-11-07"
        max="2026"
        {...play('Root')}
      >
        <div class="calendar-header">
          <YearCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
            ‹
          </YearCalendar.PrevButton>
          <YearCalendar.Heading class="calendar-heading" {...play('Heading')} />
          <YearCalendar.NextButton class="calendar-nav" {...play('NextButton')}>
            ›
          </YearCalendar.NextButton>
        </div>
        <YearCalendar.YearGrid class="calendar-grid" {...play('YearGrid')}>
          {(grid) => (
            <YearCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <YearCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <YearCalendar.Cell
                          year={cell.year}
                          class="calendar-cell calendar-period-cell"
                          {...play('Cell')}
                        >
                          <YearCalendar.Year class="calendar-period" {...play('Year')} />
                        </YearCalendar.Cell>
                      )}
                    </For>
                  </YearCalendar.GridRow>
                )}
              </For>
            </YearCalendar.GridBody>
          )}
        </YearCalendar.YearGrid>
      </YearCalendar.Root>
    </Field.Root>
  )
}
