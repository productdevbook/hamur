import * as React from 'react'
import { Scheduler, type SchedulerEventData } from '@hamur/ui-react/scheduler'

const events: SchedulerEventData[] = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch with Ana', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
  { id: 'brunch', title: 'Brunch', start: '2026-11-14T11:00', end: '2026-11-14T12:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
const time = (segment: { allDay: boolean; start: string; end: string }) =>
  segment.allDay ? 'All day' : `${segment.start.slice(11)} to ${segment.end.slice(11)}`

export default function SchedulerAgendaExample() {
  const [opened, setOpened] = React.useState('Nothing opened yet.')
  return (
    <div className="stack">
      <Scheduler.Root
        className="scheduler"
        defaultView="agenda"
        events={events}
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T10:40"
        defaultDate="2026-11-10"
      >
        <div className="scheduler-toolbar">
          <Scheduler.PrevButton className="button button-square">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </Scheduler.PrevButton>
          <Scheduler.NextButton className="button button-square">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Scheduler.NextButton>
          <Scheduler.Heading className="scheduler-heading" />
        </div>
        <Scheduler.Agenda className="scheduler-agenda">
          {(agenda) => (
            <React.Fragment>
              {agenda.days
                .filter((day) => day.events.length > 0)
                .map((day) => (
                  <Scheduler.AgendaDay
                    key={day.date}
                    date={day.date}
                    className="scheduler-agenda-day"
                  >
                    <Scheduler.AgendaHeading className="scheduler-agenda-heading" />
                    {day.events.map((segment) => (
                      <Scheduler.Event
                        key={`${segment.id}@${segment.date}`}
                        event={byId.get(segment.id)!}
                        segment={segment}
                        className="scheduler-event"
                        onAction={() => setOpened(`Opened ${byId.get(segment.id)!.title}`)}
                      >
                        <span className="scheduler-event-time">{time(segment)}</span>
                        {byId.get(segment.id)!.title}
                      </Scheduler.Event>
                    ))}
                  </Scheduler.AgendaDay>
                ))}
              <Scheduler.Empty className="muted">No events in these days.</Scheduler.Empty>
            </React.Fragment>
          )}
        </Scheduler.Agenda>
      </Scheduler.Root>
      <p className="muted scheduler-log">{opened}</p>
    </div>
  )
}
