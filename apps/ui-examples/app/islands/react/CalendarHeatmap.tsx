import { CalendarHeatmap } from '@hamur/ui-react/calendar-heatmap'
import { Tooltip } from '@hamur/ui-react/tooltip'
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
      className="heatmap"
      data={data}
      today={TODAY}
      getAriaValueText={contributionsText}
      {...play('Root')}
    >
      <CalendarHeatmap.Viewport className="heatmap-viewport" {...play('Viewport')}>
        <CalendarHeatmap.Grid className="heatmap-grid" {...play('Grid')}>
          {(layout) => (
            <>
              <CalendarHeatmap.Caption className="sr-only" {...play('Caption')}>
                Contributions in the last year
              </CalendarHeatmap.Caption>
              <CalendarHeatmap.GridHeader {...play('GridHeader')}>
                <CalendarHeatmap.GridRow {...play('GridRow')}>
                  <CalendarHeatmap.CornerCell className="heatmap-corner" {...play('CornerCell')} />
                  {layout.months.map((month) => (
                    <CalendarHeatmap.MonthHeader
                      key={month.month}
                      month={month.month}
                      className="heatmap-month"
                      {...play('MonthHeader')}
                    />
                  ))}
                </CalendarHeatmap.GridRow>
              </CalendarHeatmap.GridHeader>
              <CalendarHeatmap.GridBody {...play('GridBody')}>
                {layout.rows.map((row) => (
                  <CalendarHeatmap.GridRow key={row.key} {...play('GridRow')}>
                    <CalendarHeatmap.WeekdayHeader
                      weekday={row.weekday!.weekday}
                      className="heatmap-weekday"
                      {...play('WeekdayHeader')}
                    />
                    {row.days.map((day) => (
                      <Tooltip.Trigger
                        key={day.date}
                        handle={tooltip}
                        render={
                          <CalendarHeatmap.Cell
                            date={day.date}
                            className="heatmap-cell"
                            {...play('Cell')}
                          />
                        }
                      />
                    ))}
                  </CalendarHeatmap.GridRow>
                ))}
              </CalendarHeatmap.GridBody>
            </>
          )}
        </CalendarHeatmap.Grid>
      </CalendarHeatmap.Viewport>
      <Tooltip.Root handle={tooltip}>
        <Tooltip.Portal>
          <Tooltip.Positioner side="top" sideOffset={8}>
            <Tooltip.Popup className="tooltip">
              <CalendarHeatmap.ActiveDay {...play('ActiveDay')} />
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
      <div className="heatmap-footer">
        <CalendarHeatmap.ActiveDay className="heatmap-active" {...play('ActiveDay')} />
        <CalendarHeatmap.Legend className="heatmap-legend" {...play('Legend')}>
          <span aria-hidden="true">Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <CalendarHeatmap.LegendItem
              key={level}
              level={level}
              className="heatmap-legend-item"
              {...play('LegendItem')}
            />
          ))}
          <span aria-hidden="true">More</span>
        </CalendarHeatmap.Legend>
      </div>
    </CalendarHeatmap.Root>
  )
}
