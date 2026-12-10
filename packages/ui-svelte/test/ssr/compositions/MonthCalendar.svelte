<script lang="ts">
  import { Field } from '../../../src/field'
  import { MonthCalendar } from '../../../src/month-calendar'
</script>

<!-- A Field with a default value and bounds: the hidden month input carries `min` and `max`. -->
<Field.Root name="billing">
  <Field.Label>Billing month</Field.Label>
  <MonthCalendar.Root today="2026-11-07" min="2026-01" max="2027-12" defaultValue="2026-11">
    <MonthCalendar.PrevButton />
    <MonthCalendar.Heading />
    <MonthCalendar.ViewTrigger />
    <MonthCalendar.NextButton />
    <MonthCalendar.MonthGrid>
      {#snippet children(grid)}
        <MonthCalendar.GridBody>
          {#each grid.rows as row, index (index)}
            <MonthCalendar.GridRow>
              {#each row as entry (entry.month)}
                <MonthCalendar.Cell month={entry.month}><MonthCalendar.Month /></MonthCalendar.Cell>
              {/each}
            </MonthCalendar.GridRow>
          {/each}
        </MonthCalendar.GridBody>
      {/snippet}
    </MonthCalendar.MonthGrid>
    <MonthCalendar.YearGrid>
      {#snippet children(grid)}
        <MonthCalendar.GridBody>
          {#each grid.rows as row, index (index)}
            <MonthCalendar.GridRow>
              {#each row as entry (entry.year)}
                <MonthCalendar.Cell year={entry.year}><MonthCalendar.Year /></MonthCalendar.Cell>
              {/each}
            </MonthCalendar.GridRow>
          {/each}
        </MonthCalendar.GridBody>
      {/snippet}
    </MonthCalendar.YearGrid>
  </MonthCalendar.Root>
</Field.Root>
