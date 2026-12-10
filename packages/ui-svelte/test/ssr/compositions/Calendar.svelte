<script lang="ts">
  import { Calendar } from '../../../src/calendar'
  import { Field } from '../../../src/field'
</script>

<!-- A Field with a default value: the server render carries the filled state (no hydration diff). -->
<Field.Root name="date">
  <Field.Label>Date</Field.Label>
  <Calendar.Root today="2026-11-07" defaultValue="2026-11-12" required>
    <Calendar.PrevButton />
    <Calendar.Heading />
    <Calendar.NextButton />
    <Calendar.Grid>
      {#snippet children(grid)}
        <Calendar.GridHeader>
          <Calendar.GridRow>
            {#each grid.weekdays as weekday (weekday.index)}
              <Calendar.HeaderCell weekday={weekday.index} />
            {/each}
          </Calendar.GridRow>
        </Calendar.GridHeader>
        <Calendar.GridBody>
          {#each grid.weeks as week, index (index)}
            <Calendar.GridRow>
              {#each week as day (day.date)}
                <Calendar.Cell date={day.date}><Calendar.Day /></Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.Grid>
  </Calendar.Root>
</Field.Root>
