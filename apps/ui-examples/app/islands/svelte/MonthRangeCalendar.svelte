<script lang="ts">
  import { MonthRangeCalendar } from '@hamur/ui-svelte/month-range-calendar'
  import { play } from './_play'

  let lease = $state({ start: '2026-03', end: '2026-06' })
  function onValueChange(next: { start: string; end: string } | null) {
    if (next) lease = next
  }
</script>

<div class="stack">
  <MonthRangeCalendar.Root
    class="calendar"
    aria-label="Lease"
    locale="en-US"
    today="2026-11-07"
    defaultValue={{ start: '2026-03', end: '2026-06' }}
    {onValueChange}
    {...play('Root')}
  >
    <div class="calendar-header">
      <MonthRangeCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>‹</MonthRangeCalendar.PrevButton>
      <MonthRangeCalendar.Heading class="calendar-heading" {...play('Heading')} />
      <MonthRangeCalendar.NextButton class="calendar-nav" {...play('NextButton')}>›</MonthRangeCalendar.NextButton>
    </div>
    <MonthRangeCalendar.MonthGrid class="calendar-grid" {...play('MonthGrid')}>
      {#snippet children(grid)}
        <MonthRangeCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <MonthRangeCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.month)}
                <MonthRangeCalendar.Cell month={cell.month} class="calendar-cell calendar-period-cell" {...play('Cell')}>
                  <MonthRangeCalendar.Month class="calendar-period" {...play('Month')} />
                </MonthRangeCalendar.Cell>
              {/each}
            </MonthRangeCalendar.GridRow>
          {/each}
        </MonthRangeCalendar.GridBody>
      {/snippet}
    </MonthRangeCalendar.MonthGrid>
  </MonthRangeCalendar.Root>
  <p class="muted">Lease: {lease.start} to {lease.end}</p>
</div>
