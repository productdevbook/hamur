<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { MonthCalendar } from '@hamur/ui-svelte/month-calendar'
  import { play } from './_play'
</script>

<Field.Root name="billing" class="field">
  <Field.Label>Billing month</Field.Label>
  <MonthCalendar.Root
    class="calendar"
    locale="en-US"
    today="2026-11-07"
    min="2026-01"
    max="2027-12"
    defaultValue="2026-11"
    {...play('Root')}
  >
    <div class="calendar-header">
      <MonthCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>‹</MonthCalendar.PrevButton>
      <div class="calendar-caption">
        <MonthCalendar.Heading class="calendar-heading" {...play('Heading')} />
        <MonthCalendar.ViewTrigger class="calendar-view-trigger" {...play('ViewTrigger')}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </MonthCalendar.ViewTrigger>
      </div>
      <MonthCalendar.NextButton class="calendar-nav" {...play('NextButton')}>›</MonthCalendar.NextButton>
    </div>
    <MonthCalendar.MonthGrid class="calendar-grid" {...play('MonthGrid')}>
      {#snippet children(grid)}
        <MonthCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <MonthCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.month)}
                <MonthCalendar.Cell month={cell.month} class="calendar-cell calendar-period-cell" {...play('Cell')}>
                  <MonthCalendar.Month class="calendar-period" {...play('Month')} />
                </MonthCalendar.Cell>
              {/each}
            </MonthCalendar.GridRow>
          {/each}
        </MonthCalendar.GridBody>
      {/snippet}
    </MonthCalendar.MonthGrid>
    <MonthCalendar.YearGrid class="calendar-grid" {...play('YearGrid')}>
      {#snippet children(grid)}
        <MonthCalendar.GridBody {...play('GridBody')}>
          {#each grid.rows as row, index (index)}
            <MonthCalendar.GridRow {...play('GridRow')}>
              {#each row as cell (cell.year)}
                <MonthCalendar.Cell {...play('Cell')} year={cell.year} class="calendar-cell calendar-period-cell">
                  <MonthCalendar.Year class="calendar-period" {...play('Year')} />
                </MonthCalendar.Cell>
              {/each}
            </MonthCalendar.GridRow>
          {/each}
        </MonthCalendar.GridBody>
      {/snippet}
    </MonthCalendar.YearGrid>
  </MonthCalendar.Root>
</Field.Root>
