import { CalendarHeatmap } from '@hamur/ui-react/calendar-heatmap'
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
      className="heatmap heatmap-vertical"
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
      <CalendarHeatmap.Viewport className="heatmap-viewport" {...play('Viewport')}>
        <CalendarHeatmap.Grid className="heatmap-grid" {...play('Grid')}>
          {(layout) => (
            <>
              <CalendarHeatmap.GridHeader {...play('GridHeader')}>
                <CalendarHeatmap.GridRow {...play('GridRow')}>
                  <CalendarHeatmap.CornerCell className="heatmap-corner" {...play('CornerCell')} />
                  {layout.weekdays.map((weekday) => (
                    <CalendarHeatmap.WeekdayHeader
                      key={weekday.weekday}
                      weekday={weekday.weekday}
                      className="heatmap-weekday"
                      {...play('WeekdayHeader')}
                    />
                  ))}
                </CalendarHeatmap.GridRow>
              </CalendarHeatmap.GridHeader>
              <CalendarHeatmap.GridBody {...play('GridBody')}>
                {layout.rows.map((row) => (
                  <CalendarHeatmap.GridRow key={row.key} {...play('GridRow')}>
                    {row.month && (
                      <CalendarHeatmap.MonthHeader
                        month={row.month.month}
                        className="heatmap-month"
                        {...play('MonthHeader')}
                      />
                    )}
                    {row.days.map((day) => (
                      <CalendarHeatmap.Cell
                        key={day.date}
                        date={day.date}
                        className="heatmap-cell"
                        {...play('Cell')}
                      />
                    ))}
                  </CalendarHeatmap.GridRow>
                ))}
              </CalendarHeatmap.GridBody>
            </>
          )}
        </CalendarHeatmap.Grid>
      </CalendarHeatmap.Viewport>
      <div className="heatmap-footer">
        <CalendarHeatmap.ActiveDay className="heatmap-active" {...play('ActiveDay')} />
        <CalendarHeatmap.Legend className="heatmap-legend" {...play('Legend')}>
          {LEVELS.map((text, value) => (
            <CalendarHeatmap.LegendItem
              key={value}
              level={value}
              className="heatmap-legend-label"
              {...play('LegendItem')}
            >
              {text}
            </CalendarHeatmap.LegendItem>
          ))}
        </CalendarHeatmap.Legend>
      </div>
    </CalendarHeatmap.Root>
  )
}
