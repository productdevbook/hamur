import * as React from 'react'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
} from '@hamur/ui-react/scheduler'

const initial: SchedulerEventData[] = [
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'focus', title: 'Focus time', start: '2026-11-11T10:00', end: '2026-11-11T12:00' },
  { id: 'retro', title: 'Retro', start: '2026-11-12T11:00', end: '2026-11-12T12:00' },
]
const at = (value: string) => value.replace('T', ' ')

export default function SchedulerDragExample() {
  const [events, setEvents] = React.useState(initial)
  const [log, setLog] = React.useState('Drag an event, or a handle at its edge.')
  const handleEventChange = (change: SchedulerEventChange) => {
    setEvents((current) =>
      current.map((event) =>
        event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
      ),
    )
    const title = events.find((event) => event.id === change.id)?.title
    setLog(`${title}: ${at(change.start)} to ${at(change.end)}`)
  }
  return (
    <div className="stack">
      <Scheduler.Root
        className="scheduler"
        defaultView="workWeek"
        events={events}
        onEventChange={handleEventChange}
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T08:20"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="13:00"
      >
        <Scheduler.Grid className="scheduler-grid" aria-label="Team week">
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
                        {slot.events.map((segment) => {
                          const event = events.find((entry) => entry.id === segment.id)!
                          return (
                            <React.Fragment key={`${segment.id}@${segment.date}`}>
                              <Scheduler.Event
                                event={event}
                                segment={segment}
                                className="scheduler-event"
                              >
                                {event.title}
                              </Scheduler.Event>
                              <Scheduler.MoveHandle
                                event={event}
                                segment={segment}
                                className="scheduler-handle scheduler-move"
                              />
                              <Scheduler.ResizeHandle
                                event={event}
                                segment={segment}
                                edge="start"
                                className="scheduler-handle scheduler-resize"
                              />
                              <Scheduler.ResizeHandle
                                event={event}
                                segment={segment}
                                edge="end"
                                className="scheduler-handle scheduler-resize"
                              />
                            </React.Fragment>
                          )
                        })}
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
      <p className="muted scheduler-log">{log}</p>
    </div>
  )
}
