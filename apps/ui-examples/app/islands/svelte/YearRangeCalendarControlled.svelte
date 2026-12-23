<script lang="ts">
  import type { YearRange } from '@hamur/ui-core'
  import { YearRangeCalendar } from '@hamur/ui-svelte/year-range-calendar'
  import { play } from './_play'

  let years = $state<YearRange | null>({ start: '2021', end: '2024' })
  function onValueChange(next: YearRange | null) {
    if (next) years = next
  }
</script>

<div class="stack">
  <div class="button-row">
    <button class="button" type="button" onclick={() => (years = { start: '2020', end: '2023' })}>2020 to 2023</button>
    <button class="button" type="button" onclick={() => (years = { start: '2024', end: '2026' })}>2024 to 2026</button>
    <button class="button" type="button" onclick={() => (years = null)}>Clear</button>
  </div>
  <YearRangeCalendar.Root
    class="calendar"
    aria-label="Model years"
    locale="en-US"
    today="2026-11-07"
    value={years}
    {onValueChange}
    {...play('Root')}
  >
    <div class="calendar-header">
      <YearRangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">‹</YearRangeCalendar.PrevButton>
      <YearRangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
      <YearRangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">›</YearRangeCalendar.NextButton>
    </div>
    <YearRangeCalendar.YearGrid {...play('YearGrid')} class="calendar-grid">
      {#snippet children(grid)}
        <YearRangeCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <YearRangeCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.year)}
                <YearRangeCalendar.Cell {...play('Cell')} year={cell.year} class="calendar-cell calendar-period-cell">
                  <YearRangeCalendar.Year {...play('Year')} class="calendar-period" />
                </YearRangeCalendar.Cell>
              {/each}
            </YearRangeCalendar.GridRow>
          {/each}
        </YearRangeCalendar.GridBody>
      {/snippet}
    </YearRangeCalendar.YearGrid>
  </YearRangeCalendar.Root>
  <p class="muted">Model years: {years ? `${years.start} to ${years.end}` : 'none'}</p>
</div>
