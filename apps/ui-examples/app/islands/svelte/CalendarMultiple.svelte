<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'

  let value = $state<string[]>(['2026-11-10', '2026-11-12'])
</script>

<div class="stack">
  <Calendar.Root
    class="calendar"
    aria-label="Workout days"
    locale="en-US"
    today="2026-11-07"
    multiple
    maxSelected={5}
    defaultValue={['2026-11-10', '2026-11-12']}
    onValueChange={(next: string[]) => (value = next)}
  >
    <div class="calendar-header">
      <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
      <Calendar.Heading class="calendar-heading" />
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
  </Calendar.Root>
  <p class="muted">Selected ({value.length} of 5): {value.join(', ') || 'none'}</p>
</div>
