<script lang="ts">
  import { MonthRangeCalendar } from '../../../src/month-range-calendar'
</script>

<!-- Two years, so the range runs across both grids; a range submits `name-start` and `name-end`. -->
<MonthRangeCalendar.Root
  aria-label="Season"
  today="2026-11-07"
  defaultValue={{ start: '2026-10', end: '2027-03' }}
  visibleYears={2}
  name="season"
>
  <MonthRangeCalendar.PrevButton />
  <MonthRangeCalendar.NextButton />
  {#each [0, 1] as offset (offset)}
    <MonthRangeCalendar.Heading {offset} />
    <MonthRangeCalendar.MonthGrid {offset}>
      {#snippet children(grid)}
        <MonthRangeCalendar.GridBody>
          {#each grid.rows as row, index (index)}
            <MonthRangeCalendar.GridRow>
              {#each row as entry (entry.month)}
                <MonthRangeCalendar.Cell month={entry.month}>
                  <MonthRangeCalendar.Month />
                </MonthRangeCalendar.Cell>
              {/each}
            </MonthRangeCalendar.GridRow>
          {/each}
        </MonthRangeCalendar.GridBody>
      {/snippet}
    </MonthRangeCalendar.MonthGrid>
  {/each}
</MonthRangeCalendar.Root>
