<script lang="ts">
  import { WeekCalendar } from '../../src/week-calendar'
</script>

<WeekCalendar.Grid>
  {#snippet children(grid)}
    <WeekCalendar.GridHeader>
      <WeekCalendar.GridRow>
        <WeekCalendar.WeekNumberHeaderCell>Wk</WeekCalendar.WeekNumberHeaderCell>
        {#each grid.weekdays as weekday (weekday.index)}
          <WeekCalendar.HeaderCell weekday={weekday.index} />
        {/each}
      </WeekCalendar.GridRow>
    </WeekCalendar.GridHeader>
    <WeekCalendar.GridBody>
      {#each grid.weeks as entry (entry.week.start)}
        <WeekCalendar.Row value={entry.week.start}>
          <WeekCalendar.WeekNumber />
          {#each entry.days as day (day.date)}
            <WeekCalendar.Cell date={day.date}><WeekCalendar.Day /></WeekCalendar.Cell>
          {/each}
        </WeekCalendar.Row>
      {/each}
    </WeekCalendar.GridBody>
  {/snippet}
</WeekCalendar.Grid>
