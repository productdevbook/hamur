<script lang="ts">
  import { MonthCalendar } from '@hamur/ui-svelte/month-calendar'

  const isSummerBreak = (month: string) => month.endsWith('-07') || month.endsWith('-08')
  let value = $state<string | null>(null)
</script>

<div class="stack">
  <MonthCalendar.Root
    class="calendar"
    aria-label="Course start"
    aria-describedby="month-calendar-limits-rule"
    locale="en-US"
    today="2026-11-07"
    min="2026-11"
    max="2027-10"
    isMonthUnavailable={isSummerBreak}
    onValueChange={(next: string | null) => (value = next)}
  >
    <div class="calendar-header">
      <MonthCalendar.PrevButton class="calendar-nav">‹</MonthCalendar.PrevButton>
      <MonthCalendar.Heading class="calendar-heading" />
      <MonthCalendar.NextButton class="calendar-nav">›</MonthCalendar.NextButton>
    </div>
    <MonthCalendar.MonthGrid class="calendar-grid">
      {#snippet children(grid)}
        <MonthCalendar.GridBody>
          {#each grid.rows as row, index (index)}
            <MonthCalendar.GridRow>
              {#each row as cell (cell.month)}
                <MonthCalendar.Cell month={cell.month} class="calendar-cell calendar-period-cell">
                  <MonthCalendar.Month class="calendar-period" />
                </MonthCalendar.Cell>
              {/each}
            </MonthCalendar.GridRow>
          {/each}
        </MonthCalendar.GridBody>
      {/snippet}
    </MonthCalendar.MonthGrid>
  </MonthCalendar.Root>
  <p id="month-calendar-limits-rule" class="muted">
    From November 2026 to October 2027. No course starts in July or August.
  </p>
  <p class="muted">Start: {value ?? 'none'}</p>
</div>
