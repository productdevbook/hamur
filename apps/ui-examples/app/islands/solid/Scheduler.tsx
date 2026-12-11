import { createSignal, For, Show } from 'solid-js'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
  type SchedulerView,
} from '@hamur/ui-solid/scheduler'
import { Toggle } from '@hamur/ui-solid/toggle'
import { ToggleGroup } from '@hamur/ui-solid/toggle-group'
import { play } from './_play'

const initial: SchedulerEventData[] = [
  { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
  { id: 'one-on-one', title: '1:1', start: '2026-11-12T11:00', end: '2026-11-12T11:30' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
]

// The time on the first row of each hour only. A function call, not a ternary in the prop: a
// ternary compiles to a memo whose hydration key differs between the server and the browser.
const hourOf = (row: { hourStart: boolean; time: string }) => (row.hourStart ? row.time : undefined)

export default function SchedulerExample() {
  const [view, setView] = createSignal<SchedulerView>('week')
  const [events, setEvents] = createSignal(initial)
  const find = (id: string) => events().find((event) => event.id === id)!
  const handleEventChange = (change: SchedulerEventChange) => {
    setEvents((current) =>
      current.map((event) =>
        event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
      ),
    )
  }
  return (
    <Scheduler.Root
      class="scheduler"
      view={view()}
      events={events()}
      locale="en-US"
      today="2026-11-10"
      now="2026-11-10T10:40"
      defaultDate="2026-11-10"
      minTime="08:00"
      maxTime="15:00"
      {...play('Root', { onEventChange: handleEventChange })}
    >
      <div class="scheduler-toolbar">
        <Scheduler.PrevButton class="button button-square" {...play('PrevButton')}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Scheduler.PrevButton>
        <Scheduler.TodayButton class="button" {...play('TodayButton')}>
          Today
        </Scheduler.TodayButton>
        <Scheduler.NextButton class="button button-square" {...play('NextButton')}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Scheduler.NextButton>
        <Scheduler.Heading class="scheduler-heading" {...play('Heading')} />
        <ToggleGroup
          class="toggle-group"
          aria-label="View"
          value={[view()]}
          onValueChange={(next: string[]) => {
            if (next[0]) setView(next[0] as SchedulerView)
          }}
        >
          <Toggle class="toggle" value="day">
            Day
          </Toggle>
          <Toggle class="toggle" value="workWeek">
            Work week
          </Toggle>
          <Toggle class="toggle" value="week">
            Week
          </Toggle>
        </ToggleGroup>
      </div>
      <Scheduler.Grid class="scheduler-grid" {...play('Grid')}>
        {(grid) => (
          <>
            <Scheduler.GridHeader {...play('GridHeader')}>
              <Scheduler.GridRow class="scheduler-row" {...play('GridRow')}>
                <Scheduler.HeaderCell {...play('HeaderCell')} class="scheduler-header-cell" />
                <For each={grid.days} keyed={(day) => day.date}>
                  {(day) => (
                    <Scheduler.HeaderCell
                      date={day().date}
                      class="scheduler-header-cell"
                      {...play('HeaderCell')}
                    />
                  )}
                </For>
              </Scheduler.GridRow>
              <Scheduler.GridRow {...play('GridRow')} class="scheduler-row">
                <Scheduler.RowHeader class="scheduler-row-header" {...play('RowHeader')} />
                <For each={grid.allDay} keyed={(cell) => cell.date}>
                  {(cell) => (
                    <Scheduler.Slot
                      {...play('Slot')}
                      date={cell().date}
                      class="scheduler-slot scheduler-all-day"
                    >
                      <For
                        each={cell().events}
                        keyed={(segment) => `${segment.id}@${segment.date}`}
                      >
                        {(segment) => (
                          <Scheduler.Event
                            {...play('Event')}
                            event={find(segment().id)}
                            segment={segment()}
                            class="scheduler-event"
                          >
                            {find(segment().id).title}
                          </Scheduler.Event>
                        )}
                      </For>
                    </Scheduler.Slot>
                  )}
                </For>
              </Scheduler.GridRow>
            </Scheduler.GridHeader>
            <Scheduler.GridBody {...play('GridBody')}>
              <For each={grid.rows} keyed={(row) => row.time}>
                {(row, rowIndex) => (
                  <Scheduler.GridRow {...play('GridRow')} class="scheduler-row">
                    <Scheduler.RowHeader
                      {...play('RowHeader')}
                      time={hourOf(row())}
                      class="scheduler-row-header"
                    />
                    <For each={row().slots} keyed={(slot) => slot.start}>
                      {(slot, dayIndex) => (
                        <Scheduler.Slot
                          start={slot().start}
                          class="scheduler-slot"
                          {...play('Slot')}
                        >
                          <For
                            each={slot().events}
                            keyed={(segment) => `${segment.id}@${segment.date}`}
                          >
                            {(segment) => (
                              <Scheduler.Event
                                event={find(segment().id)}
                                segment={segment()}
                                class="scheduler-event"
                                {...play('Event')}
                              >
                                {find(segment().id).title}
                              </Scheduler.Event>
                            )}
                          </For>
                          <Show when={grid.placeholder?.slot === slot().start}>
                            <Scheduler.Placeholder
                              {...play('Placeholder')}
                              class="scheduler-placeholder"
                            />
                          </Show>
                          <Show
                            when={rowIndex() === 0 && grid.now?.date === grid.days[dayIndex()].date}
                          >
                            <Scheduler.NowIndicator
                              class="scheduler-now"
                              {...play('NowIndicator')}
                            />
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
  )
}
