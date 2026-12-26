import { For } from 'solid-js'
import {
  AvailabilityGrid,
  AvailabilityGridCell,
  AvailabilityGridDayHeader,
  AvailabilityGridGrid,
  AvailabilityGridGridBody,
  AvailabilityGridGridHeader,
  AvailabilityGridGridRow,
  AvailabilityGridTimeHeader,
} from '@hamur/ui/solid/availability-grid'

const days = [1, 2, 3] as const
const hours = [{ day: 1, start: '09:00', end: '11:00' }] as const
const labels = { grid: 'Working hours' }
const blocked = (day: number | string, time: string) => day === 2 && time === '10:00'
export default function AvailabilityGridDemo() {
  return (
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
        {(layout) => (
          <>
            <AvailabilityGridGridHeader>
              <AvailabilityGridGridRow>
                <td />
                <For each={layout.days}>{(day) => <AvailabilityGridDayHeader day={day.day} />}</For>
              </AvailabilityGridGridRow>
            </AvailabilityGridGridHeader>
            <AvailabilityGridGridBody>
              <For each={layout.rows}>
                {(row) => (
                  <AvailabilityGridGridRow>
                    <AvailabilityGridTimeHeader time={row.time} />
                    <For each={layout.days}>
                      {(day) => <AvailabilityGridCell day={day.day} time={row.time} />}
                    </For>
                  </AvailabilityGridGridRow>
                )}
              </For>
            </AvailabilityGridGridBody>
          </>
        )}
      </AvailabilityGridGrid>
    </AvailabilityGrid>
  )
}
