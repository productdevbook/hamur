import {
  AvailabilityGrid,
  AvailabilityGridCell,
  AvailabilityGridDayHeader,
  AvailabilityGridGrid,
  AvailabilityGridGridBody,
  AvailabilityGridGridHeader,
  AvailabilityGridGridRow,
  AvailabilityGridTimeHeader,
} from '@hamur/ui/react/availability-grid'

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
                {layout.days.map((day) => (
                  <AvailabilityGridDayHeader key={day.day} day={day.day} />
                ))}
              </AvailabilityGridGridRow>
            </AvailabilityGridGridHeader>
            <AvailabilityGridGridBody>
              {layout.rows.map((row) => (
                <AvailabilityGridGridRow key={row.time}>
                  <AvailabilityGridTimeHeader time={row.time} />
                  {layout.days.map((day) => (
                    <AvailabilityGridCell key={day.day} day={day.day} time={row.time} />
                  ))}
                </AvailabilityGridGridRow>
              ))}
            </AvailabilityGridGridBody>
          </>
        )}
      </AvailabilityGridGrid>
    </AvailabilityGrid>
  )
}
