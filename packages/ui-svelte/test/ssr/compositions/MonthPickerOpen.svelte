<script lang="ts">
  import { MonthPicker } from '../../../src/month-picker'
  import { MonthCalendar } from '../../../src/month-calendar'
</script>

<!-- Open from the start: `today` gives the calendar its year on the server. -->
<MonthPicker.Root defaultOpen today="2026-11-07" defaultValue="2026-09">
  <MonthPicker.Control aria-label="Start month">
    <MonthPicker.Input />
    <MonthPicker.Trigger>Open</MonthPicker.Trigger>
  </MonthPicker.Control>
  <MonthPicker.Portal>
    <MonthPicker.Positioner>
      <MonthPicker.Popup>
        <MonthPicker.Preset value={(today) => today}>This month</MonthPicker.Preset>
        <MonthPicker.Calendar>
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
                      <MonthCalendar.Cell month={entry.month}>
                        <MonthCalendar.Month />
                      </MonthCalendar.Cell>
                    {/each}
                  </MonthCalendar.GridRow>
                {/each}
              </MonthCalendar.GridBody>
            {/snippet}
          </MonthCalendar.MonthGrid>
        </MonthPicker.Calendar>
        <MonthPicker.Close>Close</MonthPicker.Close>
      </MonthPicker.Popup>
    </MonthPicker.Positioner>
  </MonthPicker.Portal>
</MonthPicker.Root>
