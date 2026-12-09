<script lang="ts">
  import { Field } from '../../../src/field'
  import { YearCalendar } from '../../../src/year-calendar'
</script>

<!-- A Field with a default value: the page of the value and the hidden number input render on the server. -->
<Field.Root name="graduation">
  <Field.Label>Graduation year</Field.Label>
  <YearCalendar.Root today="2026-11-07" max="2030" defaultValue="2024" required>
    <YearCalendar.PrevButton />
    <YearCalendar.Heading />
    <YearCalendar.NextButton />
    <YearCalendar.YearGrid>
      {#snippet children(grid)}
        <YearCalendar.GridBody>
          {#each grid.rows as row, index (index)}
            <YearCalendar.GridRow>
              {#each row as entry (entry.year)}
                <YearCalendar.Cell year={entry.year}><YearCalendar.Year /></YearCalendar.Cell>
              {/each}
            </YearCalendar.GridRow>
          {/each}
        </YearCalendar.GridBody>
      {/snippet}
    </YearCalendar.YearGrid>
  </YearCalendar.Root>
</Field.Root>
