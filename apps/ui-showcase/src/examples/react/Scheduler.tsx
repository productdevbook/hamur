import * as React from 'react'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
  type SchedulerView,
} from '@hamur/ui-react/scheduler'
import { Toggle } from '@hamur/ui-react/toggle'
import { ToggleGroup } from '@hamur/ui-react/toggle-group'
import { play } from '../play'

const initial: SchedulerEventData[] = [
  { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
  { id: 'one-on-one', title: '1:1', start: '2026-11-12T11:00', end: '2026-11-12T11:30' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
]

export default function SchedulerExample() {
  const [view, setView] = React.useState<SchedulerView>('week')
  const [events, setEvents] = React.useState(initial)
  const find = (id: string) => events.find((event) => event.id === id)!
  const handleEventChange = (change: SchedulerEventChange) => {
    setEvents((current) =>
      current.map((event) =>
        event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
      ),
    )
  }
  return (
    <Scheduler.Root
      className="scheduler"
      view={view}
      events={events}
      locale="en-US"
      today="2026-11-10"
      now="2026-11-10T10:40"
      defaultDate="2026-11-10"
      minTime="08:00"
      maxTime="15:00"
      {...play('Root', { onEventChange: handleEventChange })}
    >
      <div className="scheduler-toolbar">
        <Scheduler.PrevButton className="button button-square" {...play('PrevButton')}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Scheduler.PrevButton>
        <Scheduler.TodayButton className="button" {...play('TodayButton')}>
          Today
        </Scheduler.TodayButton>
        <Scheduler.NextButton className="button button-square" {...play('NextButton')}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Scheduler.NextButton>
        <Scheduler.Heading className="scheduler-heading" {...play('Heading')} />
        <ToggleGroup
          className="toggle-group"
          aria-label="View"
          value={[view]}
          onValueChange={(next: string[]) => {
            if (next[0]) setView(next[0] as SchedulerView)
          }}
        >
          <Toggle className="toggle" value="day">
            Day
          </Toggle>
          <Toggle className="toggle" value="workWeek">
            Work week
          </Toggle>
          <Toggle className="toggle" value="week">
            Week
          </Toggle>
        </ToggleGroup>
      </div>
      <Scheduler.Grid className="scheduler-grid" {...play('Grid')}>
        {(grid) => (
          <React.Fragment>
            <Scheduler.GridHeader {...play('GridHeader')}>
              <Scheduler.GridRow className="scheduler-row" {...play('GridRow')}>
                <Scheduler.HeaderCell {...play('HeaderCell')} className="scheduler-header-cell" />
                {grid.days.map((day) => (
                  <Scheduler.HeaderCell
                    key={day.date}
                    date={day.date}
                    className="scheduler-header-cell"
                    {...play('HeaderCell')}
                  />
                ))}
              </Scheduler.GridRow>
              <Scheduler.GridRow {...play('GridRow')} className="scheduler-row">
                <Scheduler.RowHeader className="scheduler-row-header" {...play('RowHeader')} />
                {grid.allDay.map((cell) => (
                  <Scheduler.Slot
                    {...play('Slot')}
                    key={cell.date}
                    date={cell.date}
                    className="scheduler-slot scheduler-all-day"
                  >
                    {cell.events.map((segment) => (
                      <Scheduler.Event
                        {...play('Event')}
                        key={`${segment.id}@${segment.date}`}
                        event={find(segment.id)}
                        segment={segment}
                        className="scheduler-event"
                      >
                        {find(segment.id).title}
                      </Scheduler.Event>
                    ))}
                  </Scheduler.Slot>
                ))}
              </Scheduler.GridRow>
            </Scheduler.GridHeader>
            <Scheduler.GridBody {...play('GridBody')}>
              {grid.rows.map((row, rowIndex) => (
                <Scheduler.GridRow {...play('GridRow')} key={row.time} className="scheduler-row">
                  <Scheduler.RowHeader
                    {...play('RowHeader')}
                    time={row.hourStart ? row.time : undefined}
                    className="scheduler-row-header"
                  />
                  {row.slots.map((slot, dayIndex) => (
                    <Scheduler.Slot
                      key={slot.start}
                      start={slot.start}
                      className="scheduler-slot"
                      {...play('Slot')}
                    >
                      {slot.events.map((segment) => (
                        <Scheduler.Event
                          key={`${segment.id}@${segment.date}`}
                          event={find(segment.id)}
                          segment={segment}
                          className="scheduler-event"
                          {...play('Event')}
                        >
                          {find(segment.id).title}
                        </Scheduler.Event>
                      ))}
                      {grid.placeholder?.slot === slot.start ? (
                        <Scheduler.Placeholder
                          {...play('Placeholder')}
                          className="scheduler-placeholder"
                        />
                      ) : null}
                      {rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date ? (
                        <Scheduler.NowIndicator
                          className="scheduler-now"
                          {...play('NowIndicator')}
                        />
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
  )
}
