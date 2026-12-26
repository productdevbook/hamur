<script lang="ts">
  import {
    AvailabilityGrid,
    AvailabilityGridCell,
    AvailabilityGridDayHeader,
    AvailabilityGridGrid,
    AvailabilityGridGridBody,
    AvailabilityGridGridHeader,
    AvailabilityGridGridRow,
    AvailabilityGridTimeHeader,
  } from '@hamur/ui/svelte/availability-grid/index.js'
  const days = [1, 2, 3] as const
  const hours = [{ day: 1, start: '09:00', end: '11:00' }] as const
  const labels = { grid: 'Working hours' }
  const blocked = (day: number | string, time: string) => day === 2 && time === '10:00'
</script>

<AvailabilityGrid
  days={days}
  minTime="09:00"
  maxTime="12:00"
  slotDuration={60}
  defaultValue={hours}
  isSlotUnavailable={blocked}
  labels={labels}
>
    <AvailabilityGridGrid>
      {#snippet children(layout)}
        <AvailabilityGridGridHeader>
          <AvailabilityGridGridRow>
            <td></td>
            {#each layout.days as day (day.day)}
              <AvailabilityGridDayHeader day={day.day} />
            {/each}
          </AvailabilityGridGridRow>
        </AvailabilityGridGridHeader>
        <AvailabilityGridGridBody>
          {#each layout.rows as row (row.time)}
            <AvailabilityGridGridRow>
              <AvailabilityGridTimeHeader time={row.time} />
              {#each layout.days as day (day.day)}
                <AvailabilityGridCell day={day.day} time={row.time} />
              {/each}
            </AvailabilityGridGridRow>
          {/each}
        </AvailabilityGridGridBody>
      {/snippet}
    </AvailabilityGridGrid>
</AvailabilityGrid>
