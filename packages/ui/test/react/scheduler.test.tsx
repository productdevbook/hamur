import type * as React from 'react'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../react/button.tsx'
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
} from '../../react/scheduler.tsx'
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
    <Scheduler className="mt-7" view="day" defaultDate={day.today} {...day} events={events}>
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
                {grid.days.map((d) => (
                  <SchedulerHeaderCell key={d.date} date={d.date} />
                ))}
              </SchedulerGridRow>
              <SchedulerGridRow>
                <SchedulerRowHeader />
                {grid.allDay.map((cell) => (
                  <SchedulerSlot key={cell.date} date={cell.date}>
                    <SchedulerMoreButton date={cell.date} count={2}>
                      +2
                    </SchedulerMoreButton>
                  </SchedulerSlot>
                ))}
              </SchedulerGridRow>
            </SchedulerGridHeader>
            <SchedulerGridBody>
              {grid.rows.map((row, rowIndex) => (
                <SchedulerGridRow key={row.time}>
                  <SchedulerRowHeader time={row.hourStart ? row.time : undefined} />
                  {row.slots.map((s) => (
                    <SchedulerSlot key={s.start} start={s.start}>
                      {s.events.map((segment) => {
                        const event = events.find((e) => e.id === segment.id)!
                        return (
                          <SchedulerEventGroup key={segment.id} event={event} segment={segment} />
                        )
                      })}
                      {grid.placeholder?.slot === s.start ? <SchedulerPlaceholder /> : null}
                      {rowIndex === 0 && grid.now ? <SchedulerNowIndicator /> : null}
                    </SchedulerSlot>
                  ))}
                </SchedulerGridRow>
              ))}
            </SchedulerGridBody>
          </>
        )}
      </SchedulerGrid>
    </Scheduler>
  )
}

function SchedulerEventGroup(props: React.ComponentProps<typeof SchedulerEvent>) {
  return (
    <>
      <SchedulerEvent {...props}>{props.event.title}</SchedulerEvent>
      <SchedulerMoveHandle event={props.event} segment={props.segment} />
      <SchedulerResizeHandle event={props.event} segment={props.segment} edge="end" />
    </>
  )
}

function AgendaView() {
  return (
    <Scheduler view="agenda" agendaDays={2} defaultDate={day.today} {...day} events={[]}>
      <SchedulerHeading />
      <SchedulerAgenda>
        {(agenda) =>
          agenda.days.map((d) => (
            <SchedulerAgendaDay key={d.date} date={d.date}>
              <SchedulerAgendaHeading />
            </SchedulerAgendaDay>
          ))
        }
      </SchedulerAgenda>
      <SchedulerEmpty>No events</SchedulerEmpty>
    </Scheduler>
  )
}

describe('Scheduler', () => {
  it("renders the Day view's parts with their classes, lucide's icons and names", async () => {
    await render(<DayView />)
    expectScheduler(classNames, iconClassNames)
  })

  it('shows the next day on a press of the NextButton', async () => {
    await render(<DayView />)
    await expectNextShowsTomorrow(interact)
  })

  it('draws the move Placeholder when Enter picks the Event up', async () => {
    await render(<DayView />)
    await expectGrabShowsPlaceholder(styles.schedulerPlaceholderClassName, interact)
  })

  it('renders the agenda of an empty range with its day groups and the Empty', async () => {
    await render(<AgendaView />)
    expectAgenda(agendaClassNames)
  })
})
