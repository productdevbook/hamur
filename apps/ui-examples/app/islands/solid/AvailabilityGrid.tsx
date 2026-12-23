import { createSignal, For } from 'solid-js'
import { AvailabilityGrid } from '@hamur/ui-solid/availability-grid'
import type { AvailabilityRange } from '@hamur/ui-solid/availability-grid'

function hoursOf(value: readonly AvailabilityRange[]) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  return value.reduce((sum, painted) => sum + minutes(painted.end) - minutes(painted.start), 0) / 60
}

export default function AvailabilityGridExample() {
  const [value, setValue] = createSignal<readonly AvailabilityRange[]>([
    { day: 1, start: '09:00', end: '12:00' },
    { day: 1, start: '13:00', end: '17:00' },
    { day: 3, start: '10:00', end: '16:00' },
  ])
  return (
    <div class="availability-stack">
      <AvailabilityGrid.Root
        class="availability"
        days={[1, 2, 3, 4, 5]}
        minTime="08:00"
        maxTime="18:00"
        value={value()}
        onValueChange={setValue}
        labels={{ grid: 'Working hours' }}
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
      <p class="muted">{hoursOf(value())} hours a week</p>
    </div>
  )
}
