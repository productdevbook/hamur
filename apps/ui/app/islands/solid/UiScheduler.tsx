import { For, Show, createSignal } from 'solid-js'
import type { SchedulerEventChange, SchedulerEventData } from '@hamur/ui-solid/scheduler'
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
} from '@hamur/ui/solid/scheduler'

const initialEvents: SchedulerEventData[] = [
  { id: 'planning', title: 'Planning', start: '2026-11-09T10:00', end: '2026-11-09T11:30' },
  { id: 'review', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Team lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
  { id: 'one-on-one', title: '1:1', start: '2026-11-12T14:00', end: '2026-11-12T14:30' },
  { id: 'offsite', title: 'Offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
]

// The RowHeader's `time` through a call rather than a ternary in the prop.
const timeOf = (row: { time: string; hourStart: boolean }) => (row.hourStart ? row.time : undefined)

export default function SchedulerDemo() {
  const [events, setEvents] = createSignal(initialEvents)
  const move = (change: SchedulerEventChange) =>
    setEvents((list) =>
      list.map((e) => (e.id === change.id ? { ...e, start: change.start, end: change.end } : e)),
    )
  const eventOf = (id: string) => events().find((e) => e.id === id)!

  // Index-keyed lists keep each element while the model is rebuilt, so focus stays on a handle.
  return (
    <Scheduler
      view="workWeek"
      defaultDate="2026-11-10"
      minTime="08:00"
      maxTime="18:00"
      scrollToTime="09:00"
      events={events()}
      onEventChange={move}
      class="w-4xl max-w-full [--scheduler-gutter:5rem]"
    >
      <div class="flex items-center gap-2">
        <SchedulerHeading class="me-auto" />
        <SchedulerPrevButton />
        <SchedulerTodayButton>Today</SchedulerTodayButton>
        <SchedulerNextButton />
      </div>
      <SchedulerGrid class="max-h-96">
        {(grid) => (
          <>
            <SchedulerGridHeader class="min-w-4xl">
              <SchedulerGridRow>
                <SchedulerHeaderCell aria-label="Time" />
                <For each={grid.days} keyed={false}>
                  {(day) => <SchedulerHeaderCell date={day().date} />}
                </For>
              </SchedulerGridRow>
              <SchedulerGridRow>
                <SchedulerRowHeader />
                <For each={grid.allDay} keyed={false}>
                  {(cell) => (
                    <SchedulerSlot date={cell().date}>
                      <For each={cell().events} keyed={false}>
                        {(segment) => (
                          <SchedulerEvent event={eventOf(segment().id)} segment={segment()}>
                            {eventOf(segment().id).title}
                          </SchedulerEvent>
                        )}
                      </For>
                      <Show when={grid.placeholder?.slot === cell().date}>
                        <SchedulerPlaceholder />
                      </Show>
                    </SchedulerSlot>
                  )}
                </For>
              </SchedulerGridRow>
            </SchedulerGridHeader>
            <SchedulerGridBody class="min-w-4xl">
              <For each={grid.rows} keyed={false}>
                {(row, rowIndex) => (
                  <SchedulerGridRow>
                    <SchedulerRowHeader time={timeOf(row())} />
                    <For each={row().slots} keyed={false}>
                      {(slot, dayIndex) => (
                        <SchedulerSlot start={slot().start}>
                          <For each={slot().events} keyed={false}>
                            {(segment) => (
                              <>
                                <SchedulerEvent event={eventOf(segment().id)} segment={segment()}>
                                  {eventOf(segment().id).title}
                                </SchedulerEvent>
                                <SchedulerMoveHandle
                                  event={eventOf(segment().id)}
                                  segment={segment()}
                                />
                                <SchedulerResizeHandle
                                  event={eventOf(segment().id)}
                                  segment={segment()}
                                  edge="start"
                                />
                                <SchedulerResizeHandle
                                  event={eventOf(segment().id)}
                                  segment={segment()}
                                  edge="end"
                                />
                              </>
                            )}
                          </For>
                          <Show when={grid.placeholder?.slot === slot().start}>
                            <SchedulerPlaceholder />
                          </Show>
                          <Show
                            when={rowIndex === 0 && grid.now?.date === grid.days[dayIndex]?.date}
                          >
                            <SchedulerNowIndicator />
                          </Show>
                        </SchedulerSlot>
                      )}
                    </For>
                  </SchedulerGridRow>
                )}
              </For>
            </SchedulerGridBody>
          </>
        )}
      </SchedulerGrid>
    </Scheduler>
  )
}
