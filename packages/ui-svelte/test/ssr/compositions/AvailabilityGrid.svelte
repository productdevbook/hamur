<script lang="ts">
  import { AvailabilityGrid } from '../../../src/availability-grid'

  const value = [{ day: 1 as const, start: '09:00', end: '11:00' }]
</script>

<AvailabilityGrid.Root
  minTime="09:00"
  maxTime="12:00"
  slotDuration={60}
  days={[1, 2]}
  defaultValue={value}
  name="times"
>
  <AvailabilityGrid.Grid>
    {#snippet children(layout)}
      <AvailabilityGrid.GridHeader>
        <AvailabilityGrid.GridRow>
          <td></td>
          {#each layout.days as day (day.day)}
            <AvailabilityGrid.DayHeader day={day.day} />
          {/each}
        </AvailabilityGrid.GridRow>
      </AvailabilityGrid.GridHeader>
      <AvailabilityGrid.GridBody>
        {#each layout.rows as row (row.time)}
          <AvailabilityGrid.GridRow>
            <AvailabilityGrid.TimeHeader time={row.time} />
            {#each layout.days as day (day.day)}
              <AvailabilityGrid.Cell day={day.day} time={row.time} />
            {/each}
          </AvailabilityGrid.GridRow>
        {/each}
      </AvailabilityGrid.GridBody>
    {/snippet}
  </AvailabilityGrid.Grid>
  <AvailabilityGrid.ActiveCell />
  <AvailabilityGrid.Legend>
    {#each [0, 1, 2, 3, 4] as level (level)}
      <AvailabilityGrid.LegendItem {level} />
    {/each}
  </AvailabilityGrid.Legend>
</AvailabilityGrid.Root>
