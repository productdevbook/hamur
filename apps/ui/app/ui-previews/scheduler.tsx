import * as React from 'react'
import type { SchedulerEventChange, SchedulerEventData } from '@hamur/ui-react/scheduler'
import {
  Scheduler,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
} from '@hamur/ui/react/scheduler'

const initialEvents: SchedulerEventData[] = [
  { id: 'planning', title: 'Planning', start: '2026-11-09T10:00', end: '2026-11-09T11:30' },
  { id: 'review', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Team lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
  { id: 'one-on-one', title: '1:1', start: '2026-11-12T14:00', end: '2026-11-12T14:30' },
  { id: 'offsite', title: 'Offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
]

export default function SchedulerDemo() {
  const [events, setEvents] = React.useState(initialEvents)
  const move = (change: SchedulerEventChange) =>
    setEvents((list) =>
      list.map((e) => (e.id === change.id ? { ...e, start: change.start, end: change.end } : e)),
    )
  const eventOf = (id: string) => events.find((e) => e.id === id)!

  return (
    <Scheduler
      view="workWeek"
      defaultDate="2026-11-10"
      minTime="08:00"
      maxTime="18:00"
      scrollToTime="09:00"
      events={events}
      onEventChange={move}
      className="w-4xl max-w-full [--scheduler-gutter:5rem]"
    >
      <div className="flex items-center gap-2">
        <SchedulerHeading className="me-auto" />
        <SchedulerPrevButton />
        <SchedulerTodayButton>Today</SchedulerTodayButton>
        <SchedulerNextButton />
      </div>
      <SchedulerGrid className="max-h-96">
        {(grid) => (
          <>
            <SchedulerGridHeader className="min-w-4xl">
              <SchedulerGridRow>
                <SchedulerHeaderCell aria-label="Time" />
                {grid.days.map((day) => (
                  <SchedulerHeaderCell key={day.date} date={day.date} />
                ))}
              </SchedulerGridRow>
              <SchedulerGridRow>
                <SchedulerRowHeader />
                {grid.allDay.map((cell) => (
                  <SchedulerSlot key={cell.date} date={cell.date}>
                    {cell.events.map((segment) => (
                      <SchedulerEvent
                        key={segment.id}
                        event={eventOf(segment.id)}
                        segment={segment}
                      >
                        {eventOf(segment.id).title}
                      </SchedulerEvent>
                    ))}
                    {grid.placeholder?.slot === cell.date ? <SchedulerPlaceholder /> : null}
                  </SchedulerSlot>
                ))}
              </SchedulerGridRow>
            </SchedulerGridHeader>
            <SchedulerGridBody className="min-w-4xl">
              {grid.rows.map((row, rowIndex) => (
                <SchedulerGridRow key={row.time}>
                  <SchedulerRowHeader time={row.hourStart ? row.time : undefined} />
                  {row.slots.map((slot, dayIndex) => (
                    <SchedulerSlot key={slot.start} start={slot.start}>
                      {slot.events.map((segment) => {
                        const event = eventOf(segment.id)
                        return (
                          <React.Fragment key={segment.id}>
                            <SchedulerEvent event={event} segment={segment}>
                              {event.title}
                            </SchedulerEvent>
                            <SchedulerMoveHandle event={event} segment={segment} />
                            <SchedulerResizeHandle event={event} segment={segment} edge="start" />
                            <SchedulerResizeHandle event={event} segment={segment} edge="end" />
                          </React.Fragment>
                        )
                      })}
                      {grid.placeholder?.slot === slot.start ? <SchedulerPlaceholder /> : null}
                      {rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date ? (
                        <SchedulerNowIndicator />
                      ) : null}
                    </SchedulerSlot>
                  ))}
                </SchedulerGridRow>
              ))}
            </SchedulerGridBody>
          </>
        )}
      </SchedulerGrid>
    </Scheduler>
  )
}
