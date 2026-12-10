import * as React from 'react'
import { Scheduler, type SchedulerEventData, type SchedulerRange } from '@hamur/ui-react/scheduler'

const events: SchedulerEventData[] = [
  { id: 'clinic', title: 'Clinic', start: '2026-11-10T09:00', end: '2026-11-10T11:00' },
  { id: 'rounds', title: 'Rounds', start: '2026-11-12T08:00', end: '2026-11-12T09:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
// The lunch hour every day, and Friday from noon.
const isSlotUnavailable = (start: string) =>
  start.slice(11, 13) === '12' || (start.startsWith('2026-11-13') && start.slice(11) >= '12:00')
const at = (value: string) => value.replace('T', ' ')

export default function SchedulerUnavailableExample() {
  const [value, setValue] = React.useState<SchedulerRange | null>(null)
  return (
    <div className="stack">
      <Scheduler.Root
        className="scheduler"
        defaultView="workWeek"
        events={events}
        value={value}
        onValueChange={setValue}
        isSlotUnavailable={isSlotUnavailable}
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T08:20"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="14:00"
      >
        <Scheduler.Grid className="scheduler-grid" aria-label="Book an appointment">
          {(grid) => (
            <React.Fragment>
              <Scheduler.GridHeader>
                <Scheduler.GridRow className="scheduler-row">
                  <Scheduler.HeaderCell className="scheduler-header-cell" />
                  {grid.days.map((day) => (
                    <Scheduler.HeaderCell
                      key={day.date}
                      date={day.date}
                      className="scheduler-header-cell"
                    />
                  ))}
                </Scheduler.GridRow>
              </Scheduler.GridHeader>
              <Scheduler.GridBody>
                {grid.rows.map((row) => (
                  <Scheduler.GridRow key={row.time} className="scheduler-row">
                    <Scheduler.RowHeader
                      time={row.hourStart ? row.time : undefined}
                      className="scheduler-row-header"
                    />
                    {row.slots.map((slot) => (
                      <Scheduler.Slot
                        key={slot.start}
                        start={slot.start}
                        className="scheduler-slot"
                      >
                        {slot.events.map((segment) => (
                          <Scheduler.Event
                            key={`${segment.id}@${segment.date}`}
                            event={byId.get(segment.id)!}
                            segment={segment}
                            className="scheduler-event"
                          >
                            {byId.get(segment.id)!.title}
                          </Scheduler.Event>
                        ))}
                        {grid.placeholder?.slot === slot.start ? (
                          <Scheduler.Placeholder className="scheduler-placeholder" />
                        ) : null}
                      </Scheduler.Slot>
                    ))}
                  </Scheduler.GridRow>
                ))}
              </Scheduler.GridBody>
            </React.Fragment>
          )}
        </Scheduler.Grid>
      </Scheduler.Root>
      <p className="muted scheduler-log">
        {value ? `Selected ${at(value.start)} to ${at(value.end)}` : 'Nothing selected'}
      </p>
    </div>
  )
}
