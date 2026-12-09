<script lang="ts">
  import { Calendar } from '../../src/calendar'

  /** The grid of one month, as the docs compose it inside `DatePicker.Calendar`. */
  let { offset = 0 }: { offset?: number } = $props()
</script>

<Calendar.Grid {offset}>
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
