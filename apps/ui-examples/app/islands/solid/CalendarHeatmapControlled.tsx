import { createSignal, For } from 'solid-js'
import { CalendarHeatmap } from '@hamur/ui-solid/calendar-heatmap'
import { play } from './_play'

type Day = `${number}-${number}-${number}`
type Range = { start: Day; end: Day } | null

/** Deploys in the first quarter of 2026, the same on every render. */
function deploys() {
  const data: Record<string, number> = {}
  const day = new Date('2026-01-01T00:00:00Z')
  let seed = 3
  while (day.getUTCMonth() < 3) {
    seed = (seed * 16807) % 2147483647
    if (day.getUTCDay() % 6 !== 0 && seed % 10 < 7) {
      data[day.toISOString().slice(0, 10)] = 1 + (seed % 6)
    }
    day.setUTCDate(day.getUTCDate() + 1)
  }
  return data
}

const data = deploys()
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const shortDate = (date: string) => short.format(new Date(`${date}T00:00:00Z`))

function summary(range: Range) {
  if (!range) return 'No days selected'
  let total = 0
  for (const [date, value] of Object.entries(data)) {
    if (date >= range.start && date <= range.end) total += value
  }
  return `${total} deploys from ${shortDate(range.start)} to ${shortDate(range.end)}`
}

export default function CalendarHeatmapControlledExample() {
  const [value, setValue] = createSignal<Range>({ start: '2026-03-02', end: '2026-03-06' })
  return (
    <div class="heatmap-stack">
      <CalendarHeatmap.Root
        class="heatmap"
        data={data}
        start="2026-01-01"
        end="2026-03-31"
        today="2026-03-10"
        selectionMode="range"
        value={value()}
        onValueChange={(next) => setValue(next as Range)}
        labels={{ grid: 'Deploys, {range}' }}
        {...play('Root')}
      >
        <CalendarHeatmap.Viewport class="heatmap-viewport" {...play('Viewport')}>
          <CalendarHeatmap.Grid class="heatmap-grid" {...play('Grid')}>
            {(layout) => (
              <>
                <CalendarHeatmap.GridHeader {...play('GridHeader')}>
                  <CalendarHeatmap.GridRow {...play('GridRow')}>
                    <CalendarHeatmap.CornerCell class="heatmap-corner" {...play('CornerCell')} />
                    <For each={layout.months}>
                      {(month) => (
                        <CalendarHeatmap.MonthHeader
                          month={month.month}
                          class="heatmap-month"
                          {...play('MonthHeader')}
                        />
                      )}
                    </For>
                  </CalendarHeatmap.GridRow>
                </CalendarHeatmap.GridHeader>
                <CalendarHeatmap.GridBody {...play('GridBody')}>
                  <For each={layout.rows}>
                    {(row) => (
                      <CalendarHeatmap.GridRow {...play('GridRow')}>
                        <CalendarHeatmap.WeekdayHeader
                          weekday={row.weekday!.weekday}
                          class="heatmap-weekday"
                          {...play('WeekdayHeader')}
                        />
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
      </CalendarHeatmap.Root>
      <p class="muted">{summary(value())}</p>
      <button type="button" class="button" onClick={() => setValue(null)}>
        Clear
      </button>
    </div>
  )
}
