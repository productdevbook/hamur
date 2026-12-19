import { createSignal, For } from 'solid-js'
import { YearCalendar } from '@hamur/ui-solid/year-calendar'
import { play } from './_play'

export default function YearCalendarMultipleExample() {
  const [years, setYears] = createSignal<string[]>(['2022', '2024'])
  return (
    <div class="stack">
      <YearCalendar.Root
        class="calendar"
        aria-label="Publication years"
        locale="en-US"
        today="2026-11-07"
        multiple
        maxSelected={3}
        defaultValue={['2022', '2024']}
        onValueChange={(next) => setYears(next)}
        {...play('Root')}
      >
        <div class="calendar-header">
          <YearCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">
            ‹
          </YearCalendar.PrevButton>
          <YearCalendar.Heading {...play('Heading')} class="calendar-heading" />
          <YearCalendar.NextButton {...play('NextButton')} class="calendar-nav">
            ›
          </YearCalendar.NextButton>
        </div>
        <YearCalendar.YearGrid {...play('YearGrid')} class="calendar-grid">
          {(grid) => (
            <YearCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <YearCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <YearCalendar.Cell
                          {...play('Cell')}
                          year={cell.year}
                          class="calendar-cell calendar-period-cell"
                        >
                          <YearCalendar.Year {...play('Year')} class="calendar-period" />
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
      <p class="muted">
        Selected ({years().length} of 3): {years().join(', ') || 'none'}
      </p>
    </div>
  )
}
