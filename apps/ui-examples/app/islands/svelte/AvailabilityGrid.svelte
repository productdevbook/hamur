<script lang="ts">
  import { AvailabilityGrid } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityRange } from '@hamur/ui-svelte/availability-grid'

  function hoursOf(value: readonly AvailabilityRange[]) {
    const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
    return value.reduce((sum, painted) => sum + minutes(painted.end) - minutes(painted.start), 0) / 60
  }

  let value = $state<readonly AvailabilityRange[]>([
    { day: 1, start: '09:00', end: '12:00' },
    { day: 1, start: '13:00', end: '17:00' },
    { day: 3, start: '10:00', end: '16:00' },
  ])
</script>

<div class="availability-stack">
  <AvailabilityGrid.Root
    class="availability"
    days={[1, 2, 3, 4, 5]}
    minTime="08:00"
    maxTime="18:00"
    {value}
    onValueChange={(next) => (value = next)}
    labels={{ grid: 'Working hours' }}
  >
    <AvailabilityGrid.Grid class="availability-table">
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
  </AvailabilityGrid.Root>
  <p class="muted">{hoursOf(value)} hours a week</p>
</div>
