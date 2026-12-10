import { createSignal, For, Show } from 'solid-js'
import { Scheduler, type SchedulerEventData, type SchedulerRange } from '@hamur/ui-solid/scheduler'

const events: SchedulerEventData[] = [
  { id: 'clinic', title: 'Clinic', start: '2026-11-10T09:00', end: '2026-11-10T11:00' },
  { id: 'rounds', title: 'Rounds', start: '2026-11-12T08:00', end: '2026-11-12T09:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
// The lunch hour every day, and Friday from noon.
const isSlotUnavailable = (start: string) =>
  start.slice(11, 13) === '12' || (start.startsWith('2026-11-13') && start.slice(11) >= '12:00')
const at = (value: string) => value.replace('T', ' ')

// The time on the first row of each hour only. A function call, not a ternary in the prop: a
// ternary compiles to a memo whose hydration key differs between the server and the browser.
const hourOf = (row: { hourStart: boolean; time: string }) => (row.hourStart ? row.time : undefined)

export default function SchedulerUnavailableExample() {
  const [value, setValue] = createSignal<SchedulerRange | null>(null)
  return (
    <div class="stack">
      <Scheduler.Root
        class="scheduler"
        defaultView="workWeek"
        events={events}
        value={value()}
        onValueChange={(next) => setValue(next)}
        isSlotUnavailable={isSlotUnavailable}
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T08:20"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="14:00"
      >
        <Scheduler.Grid class="scheduler-grid" aria-label="Book an appointment">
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
                                <Scheduler.Event
                                  event={byId.get(segment().id)!}
                                  segment={segment()}
                                  class="scheduler-event"
                                >
                                  {byId.get(segment().id)!.title}
                                </Scheduler.Event>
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
      <p class="muted scheduler-log">
        {value() ? `Selected ${at(value()!.start)} to ${at(value()!.end)}` : 'Nothing selected'}
      </p>
    </div>
  )
}
