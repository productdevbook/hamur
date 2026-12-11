<script lang="ts">
  import { YearRangeCalendar } from '@hamur/ui-svelte/year-range-calendar'
  import { play } from './_play'

  let years = $state({ start: '2021', end: '2024' })
  function onValueChange(next: { start: string; end: string } | null) {
    if (next) years = next
  }
</script>

<div class="stack">
  <YearRangeCalendar.Root
    class="calendar"
    aria-label="Model years"
    locale="en-US"
    today="2026-11-07"
    defaultValue={{ start: '2021', end: '2024' }}
    {onValueChange}
    {...play('Root')}
  >
    <div class="calendar-header">
      <YearRangeCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>‹</YearRangeCalendar.PrevButton>
      <YearRangeCalendar.Heading class="calendar-heading" {...play('Heading')} />
      <YearRangeCalendar.NextButton class="calendar-nav" {...play('NextButton')}>›</YearRangeCalendar.NextButton>
    </div>
    <YearRangeCalendar.YearGrid class="calendar-grid" {...play('YearGrid')}>
      {#snippet children(grid)}
        <YearRangeCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <YearRangeCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.year)}
                <YearRangeCalendar.Cell year={cell.year} class="calendar-cell calendar-period-cell" {...play('Cell')}>
                  <YearRangeCalendar.Year class="calendar-period" {...play('Year')} />
                </YearRangeCalendar.Cell>
              {/each}
            </YearRangeCalendar.GridRow>
          {/each}
        </YearRangeCalendar.GridBody>
      {/snippet}
    </YearRangeCalendar.YearGrid>
  </YearRangeCalendar.Root>
  <p class="muted">Model years: {years.start} to {years.end}</p>
</div>
