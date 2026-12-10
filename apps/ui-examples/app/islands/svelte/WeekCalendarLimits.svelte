<script lang="ts">
  import { WeekCalendar } from '@hamur/ui-svelte/week-calendar'

  const isBooked = (week: { start: string }) => week.start === '2026-11-22'
  let value = $state<string | null>(null)
</script>

<div class="stack">
  <WeekCalendar.Root
    class="calendar"
    aria-label="Sprint"
    aria-describedby="week-calendar-limits-rule"
    locale="en-US"
    today="2026-11-11"
    min="2026-11-08"
    max="2026-12-13"
    isWeekUnavailable={isBooked}
    onValueChange={(next: string | null) => (value = next)}
  >
    <div class="calendar-header">
      <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
      <WeekCalendar.Heading class="calendar-heading" />
      <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
    </div>
    <WeekCalendar.Grid class="calendar-grid week-calendar-grid">
      {#snippet children(grid)}
        <WeekCalendar.GridHeader>
          <WeekCalendar.GridRow>
            <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday">
              Wk
            </WeekCalendar.WeekNumberHeaderCell>
            {#each grid.weekdays as weekday (weekday.index)}
              <WeekCalendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
            {/each}
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody>
          {#each grid.weeks as entry (entry.week.start)}
            <WeekCalendar.Row value={entry.week.start} class="week-calendar-row">
              <WeekCalendar.WeekNumber class="week-calendar-number" />
              {#each entry.days as day (day.date)}
                <WeekCalendar.Cell date={day.date} class="week-calendar-cell">
                  <WeekCalendar.Day class="calendar-day" />
                </WeekCalendar.Cell>
              {/each}
            </WeekCalendar.Row>
          {/each}
        </WeekCalendar.GridBody>
      {/snippet}
    </WeekCalendar.Grid>
  </WeekCalendar.Root>
  <p id="week-calendar-limits-rule" class="muted">
    Weeks from November 8 to December 13. The week of November 22 is booked.
  </p>
  <p class="muted">Sprint: {value ?? 'none'}</p>
</div>
