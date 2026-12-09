<script lang="ts">
  import { YearRangePicker } from '../../../src/year-range-picker'
  import { YearRangeCalendar } from '../../../src/year-range-calendar'
</script>

<!-- Open from the start: the page of the value renders on the server. -->
<YearRangePicker.Root defaultOpen today="2026-11-07" defaultValue={{ start: '2019', end: '2023' }}>
  <YearRangePicker.Control aria-label="Tenure">
    <YearRangePicker.Input type="start" />
    <YearRangePicker.Separator>–</YearRangePicker.Separator>
    <YearRangePicker.Input type="end" />
    <YearRangePicker.Trigger>Open</YearRangePicker.Trigger>
  </YearRangePicker.Control>
  <YearRangePicker.Portal>
    <YearRangePicker.Positioner>
      <YearRangePicker.Popup>
        <YearRangePicker.Calendar>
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
        </YearRangePicker.Calendar>
      </YearRangePicker.Popup>
    </YearRangePicker.Positioner>
  </YearRangePicker.Portal>
</YearRangePicker.Root>
