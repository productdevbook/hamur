import { createSignal, For } from 'solid-js'
import { Scheduler, type SchedulerEventData } from '@hamur/ui-solid/scheduler'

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
  const [opened, setOpened] = createSignal('Nothing opened yet.')
  return (
    <div class="stack">
      <Scheduler.Root
        class="scheduler"
        defaultView="agenda"
        events={events}
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T10:40"
        defaultDate="2026-11-10"
      >
        <div class="scheduler-toolbar">
          <Scheduler.PrevButton class="button button-square">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </Scheduler.PrevButton>
          <Scheduler.NextButton class="button button-square">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Scheduler.NextButton>
          <Scheduler.Heading class="scheduler-heading" />
        </div>
        <Scheduler.Agenda class="scheduler-agenda">
          {(agenda) => (
            <>
              <For
                each={agenda.days.filter((entry) => entry.events.length > 0)}
                keyed={(day) => day.date}
              >
                {(day) => (
                  <Scheduler.AgendaDay date={day().date} class="scheduler-agenda-day">
                    <Scheduler.AgendaHeading class="scheduler-agenda-heading" />
                    <For each={day().events} keyed={(segment) => `${segment.id}@${segment.date}`}>
                      {(segment) => (
                        <Scheduler.Event
                          event={byId.get(segment().id)!}
                          segment={segment()}
                          class="scheduler-event"
                          onAction={() => setOpened(`Opened ${byId.get(segment().id)!.title}`)}
                        >
                          <span class="scheduler-event-time">{time(segment())}</span>
                          {byId.get(segment().id)!.title}
                        </Scheduler.Event>
                      )}
                    </For>
                  </Scheduler.AgendaDay>
                )}
              </For>
              <Scheduler.Empty class="muted">No events in these days.</Scheduler.Empty>
            </>
          )}
        </Scheduler.Agenda>
      </Scheduler.Root>
      <p class="muted scheduler-log">{opened()}</p>
    </div>
  )
}
