<script lang="ts">
  import { RangeCalendar } from '../../../src/range-calendar'
</script>

<!-- Two months, so the second grid hides the outside days the first one shows. -->
<RangeCalendar.Root
  aria-label="Stay"
  today="2026-11-07"
  defaultValue={{ start: '2026-11-20', end: '2026-12-03' }}
  visibleMonths={2}
  name="stay"
>
  <RangeCalendar.PrevButton />
  <RangeCalendar.NextButton />
  {#each [0, 1] as offset (offset)}
    <RangeCalendar.Heading {offset} />
    <RangeCalendar.Grid {offset}>
      {#snippet children(grid)}
        <RangeCalendar.GridHeader>
          <RangeCalendar.GridRow>
            {#each grid.weekdays as weekday (weekday.index)}
              <RangeCalendar.HeaderCell weekday={weekday.index} />
            {/each}
          </RangeCalendar.GridRow>
        </RangeCalendar.GridHeader>
        <RangeCalendar.GridBody>
          {#each grid.weeks as week, index (index)}
            <RangeCalendar.GridRow>
              {#each week as day (day.date)}
                <RangeCalendar.Cell date={day.date}><RangeCalendar.Day /></RangeCalendar.Cell>
              {/each}
            </RangeCalendar.GridRow>
          {/each}
        </RangeCalendar.GridBody>
      {/snippet}
    </RangeCalendar.Grid>
  {/each}
</RangeCalendar.Root>
