<script lang="ts">
  import { CalendarHeatmap } from '@hamur/ui-svelte/calendar-heatmap'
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

  let value = $state<Range>({ start: '2026-03-02', end: '2026-03-06' })
  const summary = $derived.by(() => {
    if (!value) return 'No days selected'
    let total = 0
    for (const [date, count] of Object.entries(data)) {
      if (date >= value.start && date <= value.end) total += count
    }
    return `${total} deploys from ${shortDate(value.start)} to ${shortDate(value.end)}`
  })
</script>

<div class="heatmap-stack">
  <CalendarHeatmap.Root
    class="heatmap"
    {data}
    start="2026-01-01"
    end="2026-03-31"
    today="2026-03-10"
    selectionMode="range"
    {value}
    onValueChange={(next) => (value = next as Range)}
    labels={{ grid: 'Deploys, {range}' }}
    {...play('Root')}
  >
    <CalendarHeatmap.Viewport class="heatmap-viewport" {...play('Viewport')}>
      <CalendarHeatmap.Grid class="heatmap-grid" {...play('Grid')}>
        {#snippet children(layout)}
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
                  <CalendarHeatmap.Cell date={day.date} class="heatmap-cell" {...play('Cell')} />
                {/each}
              </CalendarHeatmap.GridRow>
            {/each}
          </CalendarHeatmap.GridBody>
        {/snippet}
      </CalendarHeatmap.Grid>
    </CalendarHeatmap.Viewport>
  </CalendarHeatmap.Root>
  <p class="muted">{summary}</p>
  <button type="button" class="button" onclick={() => (value = null)}>Clear</button>
</div>
