<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'

  let view = $state('day')
  let value = $state<string | null>('2026-11-12')
</script>

<div class="stack">
  <Calendar.Root
    class="calendar"
    aria-label="Start date"
    locale="en-US"
    today="2026-11-07"
    defaultValue="2026-11-12"
    onValueChange={(next: string | null) => (value = next)}
    onViewChange={(next: string) => (view = next)}
  >
    <div class="calendar-header">
      <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
      <div class="calendar-caption">
        <Calendar.Heading class="calendar-heading" />
        <Calendar.ViewTrigger class="calendar-view-trigger">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </Calendar.ViewTrigger>
      </div>
      <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
    </div>
    <Calendar.Grid class="calendar-grid">
      {#snippet children(grid)}
        <Calendar.GridHeader>
          <Calendar.GridRow>
            {#each grid.weekdays as weekday (weekday.index)}
              <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
            {/each}
          </Calendar.GridRow>
        </Calendar.GridHeader>
        <Calendar.GridBody>
          {#each grid.weeks as week, index (index)}
            <Calendar.GridRow>
              {#each week as day (day.date)}
                <Calendar.Cell date={day.date} class="calendar-cell">
                  <Calendar.Day class="calendar-day" />
                </Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.Grid>
    <Calendar.MonthGrid class="calendar-grid">
      {#snippet children(grid)}
        <Calendar.GridBody>
          {#each grid.rows as row, index (index)}
            <Calendar.GridRow>
              {#each row as cell (cell.month)}
                <Calendar.Cell month={cell.month} class="calendar-cell calendar-period-cell">
                  <Calendar.Month class="calendar-period" />
                </Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.MonthGrid>
    <Calendar.YearGrid class="calendar-grid">
      {#snippet children(grid)}
        <Calendar.GridBody>
          {#each grid.rows as row, index (index)}
            <Calendar.GridRow>
              {#each row as cell (cell.year)}
                <Calendar.Cell year={cell.year} class="calendar-cell calendar-period-cell">
                  <Calendar.Year class="calendar-period" />
                </Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.YearGrid>
  </Calendar.Root>
  <p class="muted">View: {view}. Date: {value ?? 'none'}</p>
</div>
