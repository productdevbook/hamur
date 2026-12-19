<script lang="ts">
  import { YearCalendar } from '@hamur/ui-svelte/year-calendar'
  import { play } from './_play'

  let years = $state<string[]>(['2022', '2024'])
</script>

<div class="stack">
  <YearCalendar.Root
    class="calendar"
    aria-label="Publication years"
    locale="en-US"
    today="2026-11-07"
    multiple
    maxSelected={3}
    defaultValue={['2022', '2024']}
    onValueChange={(next: string[]) => (years = next)}
    {...play('Root')}
  >
    <div class="calendar-header">
      <YearCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">‹</YearCalendar.PrevButton>
      <YearCalendar.Heading {...play('Heading')} class="calendar-heading" />
      <YearCalendar.NextButton {...play('NextButton')} class="calendar-nav">›</YearCalendar.NextButton>
    </div>
    <YearCalendar.YearGrid {...play('YearGrid')} class="calendar-grid">
      {#snippet children(grid)}
        <YearCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <YearCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.year)}
                <YearCalendar.Cell {...play('Cell')} year={cell.year} class="calendar-cell calendar-period-cell">
                  <YearCalendar.Year {...play('Year')} class="calendar-period" />
                </YearCalendar.Cell>
              {/each}
            </YearCalendar.GridRow>
          {/each}
        </YearCalendar.GridBody>
      {/snippet}
    </YearCalendar.YearGrid>
  </YearCalendar.Root>
  <p class="muted">Selected ({years.length} of 3): {years.join(', ') || 'none'}</p>
</div>
