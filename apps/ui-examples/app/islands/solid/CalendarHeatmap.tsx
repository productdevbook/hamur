import { For } from 'solid-js'
import { CalendarHeatmap } from '@hamur/ui-solid/calendar-heatmap'
import { Tooltip } from '@hamur/ui-solid/tooltip'
import { play } from './_play'

const TODAY = '2026-03-10'

/** A year of contributions, the same on every render: a seeded sequence, quieter at weekends. */
function contributions(end: string) {
  const data: Record<string, number> = {}
  const day = new Date(`${end}T00:00:00Z`)
  let seed = 11
  for (let index = 0; index < 366; index += 1) {
    seed = (seed * 16807) % 2147483647
    const weekend = day.getUTCDay() % 6 === 0
    if (seed % 100 >= (weekend ? 70 : 22)) {
      data[day.toISOString().slice(0, 10)] = 1 + (seed % (weekend ? 3 : 14))
    }
    day.setUTCDate(day.getUTCDate() - 1)
  }
  return data
}

const data = contributions(TODAY)
const plural = new Intl.PluralRules('en-US')
const contributionsText = (value: number) =>
  `${value} ${plural.select(value) === 'one' ? 'contribution' : 'contributions'}`

const tooltip = Tooltip.createHandle()

export default function CalendarHeatmapExample() {
  return (
    <CalendarHeatmap.Root
      class="heatmap"
      data={data}
      today={TODAY}
      getAriaValueText={contributionsText}
      {...play('Root')}
    >
      <CalendarHeatmap.Viewport class="heatmap-viewport" {...play('Viewport')}>
        <CalendarHeatmap.Grid class="heatmap-grid" {...play('Grid')}>
          {(layout) => (
            <>
              <CalendarHeatmap.Caption class="sr-only" {...play('Caption')}>
                Contributions in the last year
              </CalendarHeatmap.Caption>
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
                          <Tooltip.Trigger
                            handle={tooltip}
                            render={(props: Record<string, unknown>) => (
                              <CalendarHeatmap.Cell
                                {...props}
                                date={day.date}
                                class="heatmap-cell"
                                {...play('Cell')}
                              />
                            )}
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
      <Tooltip.Root handle={tooltip}>
        <Tooltip.Portal>
          <Tooltip.Positioner side="top" sideOffset={8}>
            <Tooltip.Popup class="tooltip">
              <CalendarHeatmap.ActiveDay {...play('ActiveDay')} />
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
      <div class="heatmap-footer">
        <CalendarHeatmap.ActiveDay class="heatmap-active" {...play('ActiveDay')} />
        <CalendarHeatmap.Legend class="heatmap-legend" {...play('Legend')}>
          <span aria-hidden="true">Less</span>
          <For each={[0, 1, 2, 3, 4]}>
            {(level) => (
              <CalendarHeatmap.LegendItem
                level={level}
                class="heatmap-legend-item"
                {...play('LegendItem')}
              />
            )}
          </For>
          <span aria-hidden="true">More</span>
        </CalendarHeatmap.Legend>
      </div>
    </CalendarHeatmap.Root>
  )
}
