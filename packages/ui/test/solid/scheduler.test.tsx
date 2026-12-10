import { For, Show } from 'solid-js'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import {
  Scheduler,
  SchedulerAgenda,
  SchedulerAgendaDay,
  SchedulerAgendaHeading,
  SchedulerEmpty,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoreButton,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
} from '../../solid/scheduler.tsx'
import * as styles from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import {
  day,
  events,
  expectAgenda,
  expectGrabShowsPlaceholder,
  expectNextShowsTomorrow,
  expectScheduler,
  navigation,
  today,
} from '../scheduler-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.schedulerClassName, 'mt-7'),
  heading: styles.schedulerHeadingClassName,
  prev: cn(buttonVariants(navigation), styles.schedulerNavigationButtonClassName),
  next: cn(buttonVariants(navigation), styles.schedulerNavigationButtonClassName),
  today: cn(buttonVariants(today), styles.schedulerNavigationButtonClassName),
  grid: styles.schedulerGridClassName,
  header: styles.schedulerGridHeaderClassName,
  body: styles.schedulerGridBodyClassName,
  row: styles.schedulerGridRowClassName,
  headerCell: styles.schedulerHeaderCellClassName,
  rowHeader: styles.schedulerRowHeaderClassName,
  slot: styles.schedulerSlotClassName,
  event: styles.schedulerEventClassName,
  move: styles.schedulerMoveHandleClassName,
  resize: styles.schedulerResizeHandleClassName,
  now: styles.schedulerNowIndicatorClassName,
  more: styles.schedulerMoreButtonClassName,
}

const iconClassNames = {
  navigation: styles.schedulerNavigationIconClassName,
  grip: styles.schedulerMoveHandleIconClassName,
}

const agendaClassNames = {
  agenda: styles.schedulerAgendaClassName,
  day: styles.schedulerAgendaDayClassName,
  heading: styles.schedulerAgendaHeadingClassName,
  empty: styles.schedulerEmptyClassName,
}

function DayView() {
  return (
    <Scheduler class="mt-7" view="day" defaultDate={day.today} {...day} events={events}>
      <SchedulerHeading />
      <SchedulerPrevButton />
      <SchedulerTodayButton>Today</SchedulerTodayButton>
      <SchedulerNextButton />
      <SchedulerGrid>
        {(grid) => (
          <>
            <SchedulerGridHeader>
              <SchedulerGridRow>
                <SchedulerHeaderCell />
                <For each={grid.days} keyed={false}>
                  {(d) => <SchedulerHeaderCell date={d().date} />}
                </For>
              </SchedulerGridRow>
              <SchedulerGridRow>
                <SchedulerRowHeader />
                <For each={grid.allDay} keyed={false}>
                  {(cell) => (
                    <SchedulerSlot date={cell().date}>
                      <SchedulerMoreButton date={cell().date} count={2}>
                        +2
                      </SchedulerMoreButton>
                    </SchedulerSlot>
                  )}
                </For>
              </SchedulerGridRow>
            </SchedulerGridHeader>
            <SchedulerGridBody>
              <For each={grid.rows} keyed={false}>
                {(row, rowIndex) => (
                  <SchedulerGridRow>
                    <SchedulerRowHeader time={timeOf(row())} />
                    <For each={row().slots} keyed={false}>
                      {(s) => (
                        <SchedulerSlot start={s().start}>
                          <For each={s().events} keyed={false}>
                            {(segment) => (
                              <>
                                <SchedulerEvent event={eventOf(segment())} segment={segment()}>
                                  {eventOf(segment()).title}
                                </SchedulerEvent>
                                <SchedulerMoveHandle
                                  event={eventOf(segment())}
                                  segment={segment()}
                                />
                                <SchedulerResizeHandle
                                  event={eventOf(segment())}
                                  segment={segment()}
                                  edge="end"
                                />
                              </>
                            )}
                          </For>
                          <Show when={grid.placeholder?.slot === s().start}>
                            <SchedulerPlaceholder />
                          </Show>
                          <Show when={rowIndex === 0 && grid.now}>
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

// Index-keyed lists keep each row, slot and Event element while the model is rebuilt (a grab
// renders the Placeholder), so the focused handle stays in the document. The RowHeader's `time`
// goes through a call, not a ternary in the prop (the adapter's README note).
function timeOf(row: { time: string; hourStart: boolean }) {
  return row.hourStart ? row.time : undefined
}

function eventOf(segment: { id: string }) {
  return events.find((event) => event.id === segment.id)!
}

function AgendaView() {
  return (
    <Scheduler view="agenda" agendaDays={2} defaultDate={day.today} {...day} events={[]}>
      <SchedulerHeading />
      <SchedulerAgenda>
        {(agenda) => (
          <For each={agenda.days} keyed={false}>
            {(d) => (
              <SchedulerAgendaDay date={d().date}>
                <SchedulerAgendaHeading />
              </SchedulerAgendaDay>
            )}
          </For>
        )}
      </SchedulerAgenda>
      <SchedulerEmpty>No events</SchedulerEmpty>
    </Scheduler>
  )
}

describe('Scheduler', () => {
  it("renders the Day view's parts with their classes, lucide's icons and names", async () => {
    await render(() => <DayView />)
    expectScheduler(classNames, iconClassNames)
  })

  it('shows the next day on a press of the NextButton', async () => {
    await render(() => <DayView />)
    await expectNextShowsTomorrow(interact)
  })

  it('draws the move Placeholder when Enter picks the Event up', async () => {
    await render(() => <DayView />)
    await expectGrabShowsPlaceholder(styles.schedulerPlaceholderClassName, interact)
  })

  it('renders the agenda of an empty range with its day groups and the Empty', async () => {
    await render(() => <AgendaView />)
    expectAgenda(agendaClassNames)
  })
})
