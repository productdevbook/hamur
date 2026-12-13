<script lang="ts">
  import type { Snippet } from 'svelte'
  import { CalendarHeatmap } from '@hamur/ui-svelte/calendar-heatmap'
  import { Tooltip } from '@hamur/ui-svelte/tooltip'
  import { play } from './_play'

  type PartSnippetProps = { children?: Snippet; [key: string]: unknown }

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
</script>

<CalendarHeatmap.Root
  class="heatmap"
  {data}
  today={TODAY}
  getAriaValueText={contributionsText}
  {...play('Root')}
>
  <CalendarHeatmap.Viewport class="heatmap-viewport" {...play('Viewport')}>
    <CalendarHeatmap.Grid class="heatmap-grid" {...play('Grid')}>
      {#snippet children(layout)}
        <CalendarHeatmap.Caption class="sr-only" {...play('Caption')}>
          Contributions in the last year
        </CalendarHeatmap.Caption>
        <CalendarHeatmap.GridHeader {...play('GridHeader')}>
          <CalendarHeatmap.GridRow {...play('GridRow')}>
            <CalendarHeatmap.CornerCell class="heatmap-corner" {...play('CornerCell')} />
            {#each layout.months as month (month.month)}
              <CalendarHeatmap.MonthHeader
                month={month.month}
                class="heatmap-month"
                {...play('MonthHeader')}
              />
            {/each}
          </CalendarHeatmap.GridRow>
        </CalendarHeatmap.GridHeader>
        <CalendarHeatmap.GridBody {...play('GridBody')}>
          {#each layout.rows as row (row.key)}
            <CalendarHeatmap.GridRow {...play('GridRow')}>
              <CalendarHeatmap.WeekdayHeader
                weekday={row.weekday!.weekday}
                class="heatmap-weekday"
                {...play('WeekdayHeader')}
              />
              {#each row.days as day (day.date)}
                {#snippet cell(props: PartSnippetProps)}
                  <CalendarHeatmap.Cell
                    {...props}
                    date={day.date}
                    class="heatmap-cell"
                    {...play('Cell')}
                  />
                {/snippet}
                <Tooltip.Trigger handle={tooltip} render={cell} />
              {/each}
            </CalendarHeatmap.GridRow>
          {/each}
        </CalendarHeatmap.GridBody>
      {/snippet}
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
      {#each [0, 1, 2, 3, 4] as level (level)}
        <CalendarHeatmap.LegendItem {level} class="heatmap-legend-item" {...play('LegendItem')} />
      {/each}
      <span aria-hidden="true">More</span>
    </CalendarHeatmap.Legend>
  </div>
</CalendarHeatmap.Root>
