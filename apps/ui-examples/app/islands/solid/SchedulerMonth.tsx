import { createSignal, For, Show } from 'solid-js'
import { Scheduler, type SchedulerEventData } from '@hamur/ui-solid/scheduler'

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
  const [expanded, setExpanded] = createSignal<string | null>(null)
  return (
    <Scheduler.Root
      class="scheduler"
      defaultView="month"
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
      <Scheduler.Grid class="scheduler-grid">
        {(grid) => (
          <>
            <Scheduler.GridHeader>
              <Scheduler.GridRow class="scheduler-row">
                <For each={grid.weekdays} keyed={(weekday) => weekday.index}>
                  {(weekday) => (
                    <Scheduler.HeaderCell weekday={weekday().index} class="scheduler-header-cell" />
                  )}
                </For>
              </Scheduler.GridRow>
            </Scheduler.GridHeader>
            <Scheduler.GridBody>
              <For each={grid.weeks} keyed={(week) => week.days[0].date}>
                {(week) => (
                  <Scheduler.GridRow class="scheduler-row">
                    <For each={week().days} keyed={(day) => day.date}>
                      {(day) => {
                        const shown = () =>
                          expanded() === day().date ? day().events : day().events.slice(0, PER_CELL)
                        return (
                          <Scheduler.Slot date={day().date} class="scheduler-cell">
                            <span class="scheduler-cell-day">{Number(day().date.slice(8))}</span>
                            <For
                              each={shown()}
                              keyed={(segment) => `${segment.id}@${segment.date}`}
                            >
                              {(segment) => (
                                <Scheduler.Event
                                  event={byId.get(segment().id)!}
                                  segment={segment()}
                                  class="scheduler-event"
                                >
                                  {byId.get(segment().id)!.title}
                                </Scheduler.Event>
                              )}
                            </For>
                            <Show when={shown().length < day().events.length}>
                              <Scheduler.MoreButton
                                date={day().date}
                                count={day().events.length - shown().length}
                                class="scheduler-more"
                                onClick={() => setExpanded(day().date)}
                              >
                                +{day().events.length - shown().length}
                              </Scheduler.MoreButton>
                            </Show>
                          </Scheduler.Slot>
                        )
                      }}
                    </For>
                  </Scheduler.GridRow>
                )}
              </For>
            </Scheduler.GridBody>
          </>
        )}
      </Scheduler.Grid>
    </Scheduler.Root>
  )
}
