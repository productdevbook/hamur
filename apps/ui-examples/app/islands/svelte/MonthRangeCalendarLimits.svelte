<script lang="ts">
  import { MonthRangeCalendar } from '@hamur/ui-svelte/month-range-calendar'
  import { play } from './_play'

  function isClosed(month: string) {
    return month.endsWith('-12')
  }

  let lease = $state<{ start: string; end: string } | null>(null)
  function onValueChange(next: { start: string; end: string } | null) {
    if (next) lease = next
  }
</script>

<div class="stack">
  <MonthRangeCalendar.Root
    class="calendar"
    aria-label="Lease"
    aria-describedby="month-range-calendar-limits-rule"
    locale="en-US"
    today="2026-11-07"
    min="2026-11"
    max="2027-10"
    isMonthUnavailable={isClosed}
    {onValueChange}
    {...play('Root')}
  >
    <div class="calendar-header">
      <MonthRangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">‹</MonthRangeCalendar.PrevButton>
      <MonthRangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
      <MonthRangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">›</MonthRangeCalendar.NextButton>
    </div>
    <MonthRangeCalendar.MonthGrid {...play('MonthGrid')} class="calendar-grid">
      {#snippet children(grid)}
        <MonthRangeCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <MonthRangeCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.month)}
                <MonthRangeCalendar.Cell {...play('Cell')} month={cell.month} class="calendar-cell calendar-period-cell">
                  <MonthRangeCalendar.Month {...play('Month')} class="calendar-period" />
                </MonthRangeCalendar.Cell>
              {/each}
            </MonthRangeCalendar.GridRow>
          {/each}
        </MonthRangeCalendar.GridBody>
      {/snippet}
    </MonthRangeCalendar.MonthGrid>
  </MonthRangeCalendar.Root>
  <p id="month-range-calendar-limits-rule" class="muted">From November 2026 to October 2027. December is closed.</p>
  <p class="muted">Lease: {lease ? `${lease.start} to ${lease.end}` : 'none'}</p>
</div>
