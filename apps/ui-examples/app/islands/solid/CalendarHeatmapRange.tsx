import { For, Show } from 'solid-js'
import { CalendarHeatmap } from '@hamur/ui-solid/calendar-heatmap'
import { play } from './_play'

/** Kilometres run in the first half of 2026, the same on every render. */
function runs() {
  const data: Record<string, number> = {}
  const day = new Date('2026-01-01T00:00:00Z')
  let seed = 5
  while (day.getUTCMonth() < 6) {
    seed = (seed * 48271) % 2147483647
    if (seed % 10 < 6) data[day.toISOString().slice(0, 10)] = 2 + (seed % 15)
    day.setUTCDate(day.getUTCDate() + 1)
  }
  return data
}

const data = runs()
const distance = (value: number) => `${value} km`
const level = (value: number) => (value >= 12 ? 3 : value >= 7 ? 2 : 1)
const LEVELS = ['No run', 'Under 7 km', '7 to 11 km', '12 km or more']

export default function CalendarHeatmapRangeExample() {
  return (
    <CalendarHeatmap.Root
      class="heatmap heatmap-vertical"
      data={data}
      start="2026-01-01"
      end="2026-06-30"
      today="2026-03-10"
      firstDayOfWeek={1}
      orientation="vertical"
      levels={4}
      getLevel={level}
      getAriaValueText={distance}
      labels={{ grid: 'Runs, {range}' }}
      {...play('Root')}
    >
      <CalendarHeatmap.Viewport class="heatmap-viewport" {...play('Viewport')}>
        <CalendarHeatmap.Grid class="heatmap-grid" {...play('Grid')}>
          {(layout) => (
            <>
              <CalendarHeatmap.GridHeader {...play('GridHeader')}>
                <CalendarHeatmap.GridRow {...play('GridRow')}>
                  <CalendarHeatmap.CornerCell class="heatmap-corner" {...play('CornerCell')} />
                  <For each={layout.weekdays}>
                    {(weekday) => (
                      <CalendarHeatmap.WeekdayHeader
                        weekday={weekday.weekday}
                        class="heatmap-weekday"
                        {...play('WeekdayHeader')}
                      />
                    )}
                  </For>
                </CalendarHeatmap.GridRow>
              </CalendarHeatmap.GridHeader>
              <CalendarHeatmap.GridBody {...play('GridBody')}>
                <For each={layout.rows}>
                  {(row) => (
                    <CalendarHeatmap.GridRow {...play('GridRow')}>
                      <Show when={row.month}>
                        {(month) => (
                          <CalendarHeatmap.MonthHeader
                            month={month().month}
                            class="heatmap-month"
                            {...play('MonthHeader')}
                          />
                        )}
                      </Show>
                      <For each={row.days}>
                        {(day) => (
                          <CalendarHeatmap.Cell
                            date={day.date}
                            class="heatmap-cell"
                            {...play('Cell')}
                          />
                        )}
                      </For>
                    </CalendarHeatmap.GridRow>
                  )}
                </For>
              </CalendarHeatmap.GridBody>
            </>
          )}
        </CalendarHeatmap.Grid>
      </CalendarHeatmap.Viewport>
      <div class="heatmap-footer">
        <CalendarHeatmap.ActiveDay class="heatmap-active" {...play('ActiveDay')} />
        <CalendarHeatmap.Legend class="heatmap-legend" {...play('Legend')}>
          <For each={LEVELS}>
            {(text, value) => (
              <CalendarHeatmap.LegendItem
                level={value()}
                class="heatmap-legend-label"
                {...play('LegendItem')}
              >
                {text}
              </CalendarHeatmap.LegendItem>
            )}
          </For>
        </CalendarHeatmap.Legend>
      </div>
    </CalendarHeatmap.Root>
  )
}
