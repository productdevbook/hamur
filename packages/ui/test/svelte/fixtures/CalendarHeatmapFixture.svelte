<script lang="ts">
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
  } from '../../../svelte/calendar-heatmap'
  import { levels, props as example } from '../../calendar-heatmap-fixture.ts'

  let { class: className }: { class?: string } = $props()
</script>

<CalendarHeatmap {...example} class={className} selectionMode="single">
  <CalendarHeatmapViewport>
    <CalendarHeatmapGrid>
      {#snippet children(layout)}
        <CalendarHeatmapCaption>Contributions</CalendarHeatmapCaption>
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
                <CalendarHeatmapCell date={day.date} />
              {/each}
            </CalendarHeatmapGridRow>
          {/each}
        </CalendarHeatmapGridBody>
      {/snippet}
    </CalendarHeatmapGrid>
  </CalendarHeatmapViewport>
  <CalendarHeatmapActiveDay />
  <CalendarHeatmapLegend>
    {#each levels as level (level)}
      <CalendarHeatmapLegendItem {level} />
    {/each}
  </CalendarHeatmapLegend>
</CalendarHeatmap>
