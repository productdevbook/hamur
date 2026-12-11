import { createSignal, For, Show } from 'solid-js'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
} from '@hamur/ui-solid/scheduler'

const initial: SchedulerEventData[] = [
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'focus', title: 'Focus time', start: '2026-11-11T10:00', end: '2026-11-11T12:00' },
  { id: 'retro', title: 'Retro', start: '2026-11-12T11:00', end: '2026-11-12T12:00' },
]
const at = (value: string) => value.replace('T', ' ')

// The time on the first row of each hour only. A function call, not a ternary in the prop: a
// ternary compiles to a memo whose hydration key differs between the server and the browser.
const hourOf = (row: { hourStart: boolean; time: string }) => (row.hourStart ? row.time : undefined)

export default function SchedulerDragExample() {
  const [events, setEvents] = createSignal(initial)
  const [log, setLog] = createSignal('Drag an event, or a handle at its edge.')
  const find = (id: string) => events().find((event) => event.id === id)!
  const handleEventChange = (change: SchedulerEventChange) => {
    const title = find(change.id).title
    setEvents((current) =>
      current.map((event) =>
        event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
      ),
    )
    setLog(`${title}: ${at(change.start)} to ${at(change.end)}`)
  }
  return (
    <div class="stack">
      <Scheduler.Root
        class="scheduler"
        defaultView="workWeek"
        events={events()}
        onEventChange={handleEventChange}
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T08:20"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="13:00"
      >
        <Scheduler.Grid class="scheduler-grid" aria-label="Team week">
          {(grid) => (
            <>
              <Scheduler.GridHeader>
                <Scheduler.GridRow class="scheduler-row">
                  <Scheduler.HeaderCell class="scheduler-header-cell" />
                  <For each={grid.days} keyed={(day) => day.date}>
                    {(day) => (
                      <Scheduler.HeaderCell date={day().date} class="scheduler-header-cell" />
                    )}
                  </For>
                </Scheduler.GridRow>
              </Scheduler.GridHeader>
              <Scheduler.GridBody>
                <For each={grid.rows} keyed={(row) => row.time}>
                  {(row) => (
                    <Scheduler.GridRow class="scheduler-row">
                      <Scheduler.RowHeader time={hourOf(row())} class="scheduler-row-header" />
                      <For each={row().slots} keyed={(slot) => slot.start}>
                        {(slot) => (
                          <Scheduler.Slot start={slot().start} class="scheduler-slot">
                            <For
                              each={slot().events}
                              keyed={(segment) => `${segment.id}@${segment.date}`}
                            >
                              {(segment) => (
                                <>
                                  <Scheduler.Event
                                    event={find(segment().id)}
                                    segment={segment()}
                                    class="scheduler-event"
                                  >
                                    {find(segment().id).title}
                                  </Scheduler.Event>
                                  <Scheduler.MoveHandle
                                    event={find(segment().id)}
                                    segment={segment()}
                                    class="scheduler-handle scheduler-move"
                                  />
                                  <Scheduler.ResizeHandle
                                    event={find(segment().id)}
                                    segment={segment()}
                                    edge="start"
                                    class="scheduler-handle scheduler-resize"
                                  />
                                  <Scheduler.ResizeHandle
                                    event={find(segment().id)}
                                    segment={segment()}
                                    edge="end"
                                    class="scheduler-handle scheduler-resize"
                                  />
                                </>
                              )}
                            </For>
                            <Show when={grid.placeholder?.slot === slot().start}>
                              <Scheduler.Placeholder class="scheduler-placeholder" />
                            </Show>
                          </Scheduler.Slot>
                        )}
                      </For>
                    </Scheduler.GridRow>
                  )}
                </For>
              </Scheduler.GridBody>
            </>
          )}
        </Scheduler.Grid>
      </Scheduler.Root>
      <p class="muted scheduler-log">{log()}</p>
    </div>
  )
}
