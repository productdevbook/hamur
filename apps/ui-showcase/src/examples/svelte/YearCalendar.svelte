<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { YearCalendar } from '@hamur/ui-svelte/year-calendar'
  import { play } from '../play'
</script>

<Field.Root name="graduation" class="field">
  <Field.Label>Graduation year</Field.Label>
  <YearCalendar.Root class="calendar" locale="en-US" today="2026-11-07" max="2026" {...play('Root')}>
    <div class="calendar-header">
      <YearCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>‹</YearCalendar.PrevButton>
      <YearCalendar.Heading class="calendar-heading" {...play('Heading')} />
      <YearCalendar.NextButton class="calendar-nav" {...play('NextButton')}>›</YearCalendar.NextButton>
    </div>
    <YearCalendar.YearGrid class="calendar-grid" {...play('YearGrid')}>
      {#snippet children(grid)}
        <YearCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <YearCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.year)}
                <YearCalendar.Cell year={cell.year} class="calendar-cell calendar-period-cell" {...play('Cell')}>
                  <YearCalendar.Year class="calendar-period" {...play('Year')} />
                </YearCalendar.Cell>
              {/each}
            </YearCalendar.GridRow>
          {/each}
        </YearCalendar.GridBody>
      {/snippet}
    </YearCalendar.YearGrid>
  </YearCalendar.Root>
</Field.Root>
