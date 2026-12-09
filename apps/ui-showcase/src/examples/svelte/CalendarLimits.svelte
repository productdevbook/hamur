<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'

  // Saturday and Sunday are booked: they can hold focus but not be chosen.
  function isWeekend(date: string) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay()
    return day === 0 || day === 6
  }
  let value = $state<string | null>(null)
</script>

<div class="stack">
  <Calendar.Root
    class="calendar"
    aria-label="Appointment"
    aria-describedby="calendar-limits-rule"
    locale="en-US"
    today="2026-11-07"
    min="2026-11-03"
    max="2026-12-18"
    isDateUnavailable={isWeekend}
    onValueChange={(next: string | null) => (value = next)}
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
  <p id="calendar-limits-rule" class="muted">
    Weekdays from November 3 to December 18. Weekends are booked.
  </p>
  <p class="muted">Appointment: {value ?? 'none'}</p>
</div>
