<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'

  // A month as the calendar takes it: `YYYY-MM`.
  type Month = `${number}-${number}`
  let month = $state<Month>('2026-11')
  let reason = $state('none')
  function onVisibleMonthChange(next: Month, details: { reason: string }) {
    month = next
    reason = details.reason
  }
</script>

<div class="stack">
  <div class="button-row">
    <button class="button" type="button" onclick={() => (month = '2026-11')}>This month</button>
    <button class="button" type="button" onclick={() => (month = '2027-03')}>March 2027</button>
  </div>
  <Calendar.Root
    class="calendar"
    aria-label="Date"
    locale="en-US"
    today="2026-11-07"
    visibleMonth={month}
    {onVisibleMonthChange}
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
  <p class="muted">Month: {month}. Last reason: {reason}</p>
</div>
