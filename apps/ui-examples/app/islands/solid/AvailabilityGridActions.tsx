import { createSignal, For } from 'solid-js'
import { AvailabilityGrid, addAvailabilityRanges } from '@hamur/ui-solid/availability-grid'
import type { AvailabilityPaintMode, AvailabilityRange } from '@hamur/ui-solid/availability-grid'
import { Toggle } from '@hamur/ui-solid/toggle'
import { ToggleGroup } from '@hamur/ui-solid/toggle-group'

function copyMonday(value: readonly AvailabilityRange[]) {
  const monday = value.filter((painted) => painted.day === 1)
  const rest = value.filter((painted) => ![2, 3, 4, 5].includes(painted.day as number))
  return addAvailabilityRanges(
    rest,
    ([2, 3, 4, 5] as const).flatMap((day) => monday.map((painted) => ({ ...painted, day }))),
  )
}

const lunch = (_day: unknown, time: string) => time === '12:00' || time === '12:30'

export default function AvailabilityGridActionsExample() {
  const [value, setValue] = createSignal<readonly AvailabilityRange[]>([
    { day: 1, start: '09:00', end: '12:00' },
  ])
  const [brush, setBrush] = createSignal<AvailabilityPaintMode>('auto')
  return (
    <div class="availability-stack">
      <ToggleGroup
        class="availability-brush"
        aria-label="Brush"
        value={[brush()]}
        onValueChange={(next: string[]) => next[0] && setBrush(next[0] as AvailabilityPaintMode)}
      >
        <Toggle class="toggle" value="auto">
          Auto
        </Toggle>
        <Toggle class="toggle" value="add">
          Paint
        </Toggle>
        <Toggle class="toggle" value="remove">
          Erase
        </Toggle>
      </ToggleGroup>
      <AvailabilityGrid.Root
        class="availability"
        days={[1, 2, 3, 4, 5]}
        minTime="09:00"
        maxTime="17:00"
        isSlotUnavailable={lunch}
        paintMode={brush()}
        value={value()}
        onValueChange={setValue}
        labels={{ grid: 'Office hours' }}
      >
        <AvailabilityGrid.Grid class="availability-table">
          {(layout) => (
            <>
              <AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridRow>
                  <td />
                  <For each={layout.days}>
                    {(day) => <AvailabilityGrid.DayHeader day={day.day} />}
                  </For>
                </AvailabilityGrid.GridRow>
              </AvailabilityGrid.GridHeader>
              <AvailabilityGrid.GridBody>
                <For each={layout.rows}>
                  {(row) => (
                    <AvailabilityGrid.GridRow>
                      <AvailabilityGrid.TimeHeader time={row.time} />
                      <For each={layout.days}>
                        {(day) => <AvailabilityGrid.Cell day={day.day} time={row.time} />}
                      </For>
                    </AvailabilityGrid.GridRow>
                  )}
                </For>
              </AvailabilityGrid.GridBody>
            </>
          )}
        </AvailabilityGrid.Grid>
      </AvailabilityGrid.Root>
      <div class="row">
        <button type="button" class="button" onClick={() => setValue(copyMonday(value()))}>
          Copy Monday to the week
        </button>
        <button type="button" class="button" onClick={() => setValue([])}>
          Clear
        </button>
      </div>
    </div>
  )
}
