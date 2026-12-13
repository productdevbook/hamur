<script lang="ts">
  import { CalendarHeatmap } from '../../../src/calendar-heatmap'

  const data = { '2026-01-05': 3, '2026-02-10': 9, '2026-03-10': 6 }
</script>

<CalendarHeatmap.Root start="2026-01-01" end="2026-03-31" today="2026-03-10" selectionMode="range" {data}>
  <CalendarHeatmap.Viewport>
    <CalendarHeatmap.Grid>
      {#snippet children(layout)}
        <CalendarHeatmap.Caption>Activity</CalendarHeatmap.Caption>
        <CalendarHeatmap.GridHeader>
          <CalendarHeatmap.GridRow>
            <CalendarHeatmap.CornerCell />
            {#each layout.months as month (month.month)}
              <CalendarHeatmap.MonthHeader month={month.month} />
            {/each}
          </CalendarHeatmap.GridRow>
        </CalendarHeatmap.GridHeader>
        <CalendarHeatmap.GridBody>
          {#each layout.rows as row (row.key)}
            <CalendarHeatmap.GridRow>
              <CalendarHeatmap.WeekdayHeader weekday={row.weekday!.weekday} />
              {#each row.days as day (day.date)}
                <CalendarHeatmap.Cell date={day.date} />
              {/each}
            </CalendarHeatmap.GridRow>
          {/each}
        </CalendarHeatmap.GridBody>
      {/snippet}
    </CalendarHeatmap.Grid>
  </CalendarHeatmap.Viewport>
  <CalendarHeatmap.Legend>
    {#each [0, 1, 2, 3, 4] as level (level)}
      <CalendarHeatmap.LegendItem {level} />
    {/each}
  </CalendarHeatmap.Legend>
  <CalendarHeatmap.ActiveDay />
</CalendarHeatmap.Root>
