import type { YearRange } from '@hamur/ui-core'
import { createSignal, For } from 'solid-js'
import { YearRangeCalendar } from '@hamur/ui-solid/year-range-calendar'
import { play } from './_play'

export default function YearRangeCalendarControlledExample() {
  const [years, setYears] = createSignal<YearRange | null>({
    start: '2021',
    end: '2024',
  })
  const label = () => {
    const range = years()
    return range ? `${range.start} to ${range.end}` : 'none'
  }
  return (
    <div class="stack">
      <div class="button-row">
        <button
          class="button"
          type="button"
          onClick={() => setYears({ start: '2020', end: '2023' })}
        >
          2020 to 2023
        </button>
        <button
          class="button"
          type="button"
          onClick={() => setYears({ start: '2024', end: '2026' })}
        >
          2024 to 2026
        </button>
        <button class="button" type="button" onClick={() => setYears(null)}>
          Clear
        </button>
      </div>
      <YearRangeCalendar.Root
        class="calendar"
        aria-label="Model years"
        locale="en-US"
        today="2026-11-07"
        value={years()}
        onValueChange={(next) => {
          if (next) setYears(next)
        }}
        {...play('Root')}
      >
        <div class="calendar-header">
          <YearRangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">
            ‹
          </YearRangeCalendar.PrevButton>
          <YearRangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
          <YearRangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">
            ›
          </YearRangeCalendar.NextButton>
        </div>
        <YearRangeCalendar.YearGrid {...play('YearGrid')} class="calendar-grid">
          {(grid) => (
            <YearRangeCalendar.GridBody {...play('GridBody')}>
              <For each={grid.rows}>
                {(row) => (
                  <YearRangeCalendar.GridRow {...play('GridRow')}>
                    <For each={row}>
                      {(cell) => (
                        <YearRangeCalendar.Cell
                          {...play('Cell')}
                          year={cell.year}
                          class="calendar-cell calendar-period-cell"
                        >
                          <YearRangeCalendar.Year {...play('Year')} class="calendar-period" />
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
      <p class="muted">Model years: {label()}</p>
    </div>
  )
}
