import { createSignal, For } from 'solid-js'
import { YearRangeCalendar } from '@hamur/ui-solid/year-range-calendar'
import { play } from '../play'

export default function YearRangeCalendarExample() {
  const [years, setYears] = createSignal({ start: '2021', end: '2024' })
  return (
    <div class="stack">
      <YearRangeCalendar.Root
        class="calendar"
        aria-label="Model years"
        locale="en-US"
        today="2026-11-07"
        defaultValue={{ start: '2021', end: '2024' }}
        onValueChange={(next) => {
          if (next) setYears(next)
        }}
        {...play('Root')}
      >
        <div class="calendar-header">
          <YearRangeCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
            ‹
          </YearRangeCalendar.PrevButton>
          <YearRangeCalendar.Heading class="calendar-heading" {...play('Heading')} />
          <YearRangeCalendar.NextButton class="calendar-nav" {...play('NextButton')}>
            ›
          </YearRangeCalendar.NextButton>
        </div>
        <YearRangeCalendar.YearGrid class="calendar-grid" {...play('YearGrid')}>
          {(grid) => (
            <YearRangeCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <YearRangeCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <YearRangeCalendar.Cell
                          year={cell.year}
                          class="calendar-cell calendar-period-cell"
                          {...play('Cell')}
                        >
                          <YearRangeCalendar.Year class="calendar-period" {...play('Year')} />
                        </YearRangeCalendar.Cell>
                      )}
                    </For>
                  </YearRangeCalendar.GridRow>
                )}
              </For>
            </YearRangeCalendar.GridBody>
          )}
        </YearRangeCalendar.YearGrid>
      </YearRangeCalendar.Root>
      <p class="muted">
        Model years: {years().start} to {years().end}
      </p>
    </div>
  )
}
