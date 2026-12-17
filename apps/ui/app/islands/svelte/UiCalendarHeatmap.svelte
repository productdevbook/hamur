<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    CalendarHeatmap,
    CalendarHeatmapActiveDay,
    CalendarHeatmapCaption,
    CalendarHeatmapCell,
    CalendarHeatmapCornerCell,
    CalendarHeatmapGrid,
    CalendarHeatmapGridBody,
    CalendarHeatmapGridHeader,
    CalendarHeatmapGridRow,
    CalendarHeatmapLegend,
    CalendarHeatmapLegendItem,
    CalendarHeatmapMonthHeader,
    CalendarHeatmapViewport,
    CalendarHeatmapWeekdayHeader,
  } from '@hamur/ui/svelte/calendar-heatmap/index.js'
  import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/svelte/tooltip/index.js'
  import { Tooltip as TooltipPrimitive } from '@hamur/ui-svelte/tooltip'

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

  const tooltip = TooltipPrimitive.createHandle()
</script>

<!-- No shadcn Calendar Heatmap; the content follows the headless one's demo. -->
<CalendarHeatmap {data} today={TODAY} getAriaValueText={contributionsText}>
  <CalendarHeatmapViewport>
    <CalendarHeatmapGrid>
      {#snippet children(layout)}
        <CalendarHeatmapCaption>Contributions in the last year</CalendarHeatmapCaption>
        <CalendarHeatmapGridHeader>
          <CalendarHeatmapGridRow>
            <CalendarHeatmapCornerCell />
            {#each layout.months as month (month.month)}
              <CalendarHeatmapMonthHeader month={month.month} />
            {/each}
          </CalendarHeatmapGridRow>
        </CalendarHeatmapGridHeader>
        <CalendarHeatmapGridBody>
          {#each layout.rows as row (row.key)}
            <CalendarHeatmapGridRow>
              <CalendarHeatmapWeekdayHeader weekday={row.weekday!.weekday} />
              {#each row.days as day (day.date)}
                {#snippet cell(props: PartSnippetProps)}
                  <CalendarHeatmapCell {...props} date={day.date} />
                {/snippet}
                <TooltipTrigger handle={tooltip} render={cell} />
              {/each}
            </CalendarHeatmapGridRow>
          {/each}
        </CalendarHeatmapGridBody>
      {/snippet}
    </CalendarHeatmapGrid>
  </CalendarHeatmapViewport>
  <Tooltip handle={tooltip}>
    <TooltipContent side="top" sideOffset={8}>
      <CalendarHeatmapActiveDay />
    </TooltipContent>
  </Tooltip>
  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <CalendarHeatmapActiveDay />
    <CalendarHeatmapLegend>
      <span aria-hidden="true">Less</span>
      {#each [0, 1, 2, 3, 4] as level (level)}
        <CalendarHeatmapLegendItem {level} />
      {/each}
      <span aria-hidden="true">More</span>
    </CalendarHeatmapLegend>
  </div>
</CalendarHeatmap>
