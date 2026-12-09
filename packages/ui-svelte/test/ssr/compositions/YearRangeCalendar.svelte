<script lang="ts">
  import { YearRangeCalendar } from '../../../src/year-range-calendar'
</script>

<!-- A range without `today`: the page comes from the value, so no clock is read on the server. -->
<YearRangeCalendar.Root aria-label="Tenure" defaultValue={{ start: '2019', end: '2023' }} name="tenure">
  <YearRangeCalendar.PrevButton />
  <YearRangeCalendar.Heading />
  <YearRangeCalendar.NextButton />
  <YearRangeCalendar.YearGrid>
    {#snippet children(grid)}
      <YearRangeCalendar.GridBody>
        {#each grid.rows as row, index (index)}
          <YearRangeCalendar.GridRow>
            {#each row as entry (entry.year)}
              <YearRangeCalendar.Cell year={entry.year}>
                <YearRangeCalendar.Year />
              </YearRangeCalendar.Cell>
            {/each}
          </YearRangeCalendar.GridRow>
        {/each}
      </YearRangeCalendar.GridBody>
    {/snippet}
  </YearRangeCalendar.YearGrid>
</YearRangeCalendar.Root>
