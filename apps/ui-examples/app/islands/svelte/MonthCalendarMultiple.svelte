<script lang="ts">
  import { MonthCalendar } from '@hamur/ui-svelte/month-calendar'

  let value = $state<string[]>(['2026-03', '2026-06'])
</script>

<div class="stack">
  <MonthCalendar.Root
    class="calendar"
    aria-label="Payout months"
    locale="en-US"
    today="2026-11-07"
    multiple
    maxSelected={4}
    defaultValue={['2026-03', '2026-06']}
    onValueChange={(next: string[]) => (value = next)}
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
  <p class="muted">Selected ({value.length} of 4): {value.join(', ') || 'none'}</p>
</div>
