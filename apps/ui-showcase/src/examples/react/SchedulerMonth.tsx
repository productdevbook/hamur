import * as React from 'react'
import { Scheduler, type SchedulerEventData } from '@hamur/ui-react/scheduler'

const events: SchedulerEventData[] = [
  { id: 'kickoff', title: 'Kickoff', start: '2026-11-02T09:00', end: '2026-11-02T10:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'demo', title: 'Demo', start: '2026-11-10T16:00', end: '2026-11-10T17:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-14', allDay: true },
  { id: 'launch', title: 'Launch', start: '2026-11-19T15:00', end: '2026-11-19T16:00' },
  { id: 'party', title: 'Party', start: '2026-11-27T18:00', end: '2026-11-27T21:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
const PER_CELL = 2

export default function SchedulerMonthExample() {
  const [expanded, setExpanded] = React.useState<string | null>(null)
  return (
    <Scheduler.Root
      className="scheduler"
      defaultView="month"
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
      <Scheduler.Grid className="scheduler-grid">
        {(grid) => (
          <React.Fragment>
            <Scheduler.GridHeader>
              <Scheduler.GridRow className="scheduler-row">
                {grid.weekdays.map((weekday) => (
                  <Scheduler.HeaderCell
                    key={weekday.index}
                    weekday={weekday.index}
                    className="scheduler-header-cell"
                  />
                ))}
              </Scheduler.GridRow>
            </Scheduler.GridHeader>
            <Scheduler.GridBody>
              {grid.weeks.map((week) => (
                <Scheduler.GridRow key={week.days[0].date} className="scheduler-row">
                  {week.days.map((day) => {
                    const shown = expanded === day.date ? day.events : day.events.slice(0, PER_CELL)
                    return (
                      <Scheduler.Slot key={day.date} date={day.date} className="scheduler-cell">
                        <span className="scheduler-cell-day">{Number(day.date.slice(8))}</span>
                        {shown.map((segment) => (
                          <Scheduler.Event
                            key={`${segment.id}@${segment.date}`}
                            event={byId.get(segment.id)!}
                            segment={segment}
                            className="scheduler-event"
                          >
                            {byId.get(segment.id)!.title}
                          </Scheduler.Event>
                        ))}
                        {shown.length < day.events.length ? (
                          <Scheduler.MoreButton
                            date={day.date}
                            count={day.events.length - shown.length}
                            className="scheduler-more"
                            onClick={() => setExpanded(day.date)}
                          >
                            +{day.events.length - shown.length}
                          </Scheduler.MoreButton>
                        ) : null}
                      </Scheduler.Slot>
                    )
                  })}
                </Scheduler.GridRow>
              ))}
            </Scheduler.GridBody>
          </React.Fragment>
        )}
      </Scheduler.Grid>
    </Scheduler.Root>
  )
}
