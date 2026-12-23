<script lang="ts">
  import { AvailabilityGrid, addAvailabilityRanges } from '@hamur/ui-svelte/availability-grid'
  import type {
    AvailabilityPaintMode,
    AvailabilityRange,
  } from '@hamur/ui-svelte/availability-grid'
  import { Toggle } from '@hamur/ui-svelte/toggle'
  import { ToggleGroup } from '@hamur/ui-svelte/toggle-group'

  function copyMonday(value: readonly AvailabilityRange[]) {
    const monday = value.filter((painted) => painted.day === 1)
    const rest = value.filter((painted) => ![2, 3, 4, 5].includes(painted.day as number))
    return addAvailabilityRanges(
      rest,
      ([2, 3, 4, 5] as const).flatMap((day) => monday.map((painted) => ({ ...painted, day }))),
    )
  }

  const lunch = (_day: unknown, time: string) => time === '12:00' || time === '12:30'

  let value = $state<readonly AvailabilityRange[]>([{ day: 1, start: '09:00', end: '12:00' }])
  let brush = $state<AvailabilityPaintMode>('auto')
</script>

<div class="availability-stack">
  <ToggleGroup
    class="availability-brush"
    aria-label="Brush"
    value={[brush]}
    onValueChange={(next: string[]) => next[0] && (brush = next[0] as AvailabilityPaintMode)}
  >
    <Toggle class="toggle" value="auto">Auto</Toggle>
    <Toggle class="toggle" value="add">Paint</Toggle>
    <Toggle class="toggle" value="remove">Erase</Toggle>
  </ToggleGroup>
  <AvailabilityGrid.Root
    class="availability"
    days={[1, 2, 3, 4, 5]}
    minTime="09:00"
    maxTime="17:00"
    isSlotUnavailable={lunch}
    paintMode={brush}
    {value}
    onValueChange={(next) => (value = next)}
    labels={{ grid: 'Office hours' }}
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
  <div class="row">
    <button type="button" class="button" onclick={() => (value = copyMonday(value))}>
      Copy Monday to the week
    </button>
    <button type="button" class="button" onclick={() => (value = [])}>Clear</button>
  </div>
</div>
