import * as React from 'react'
import * as SchedulerModule from '@base-ui/react/scheduler'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Dialog } from '@base-ui/react/dialog'
import { afterAll, beforeAll, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { firePointer } from '#test-utils'

export { setPageHidden } from '../neutral/visibility'

/**
 * Shared by the Scheduler suite. Upstream has no scheduler: decision 63
 * (`docs/design/log/scheduler.md`: the 81 rows, the API and the neutral suite plan) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `Scheduler`, and the suite skips (`ported`) instead of failing to link.
 *
 * Every fixture maps the Grid's model (`SchedulerGridData`) or the Agenda's
 * (`SchedulerAgendaData`) the way the docs will: the header row of `HeaderCell`s (an empty corner
 * first), the all-day row (a `RowHeader` without `time`, then one all-day `Slot date` per day),
 * then one body row per slot row (a `RowHeader` with `time` on the hour's first row only, then one
 * `Slot start` per day). A Slot holds the Events of the segments that start in it, each Event
 * followed by its `MoveHandle` and its two `ResizeHandle`s (an all-day segment: its MoveHandle
 * only), then the `Placeholder` when the model names that slot, then the `NowIndicator` in
 * today's first row while `grid.now` is set.
 *
 * Test ids: `root`, `heading`, `prev`, `next`, `today`, `grid`, `header`, `body`, `corner`,
 * `header-<date>`, `weekday-<index>`, `all-day-header`, `all-day-<date>`, `row-header-<time>`,
 * `slot-<start>` (a timed slot), `cell-<date>` (a month cell), `event-<id>`, `move-<id>`,
 * `resize-start-<id>`, `resize-end-<id>` (each with `data-date` its segment's date), `more-<date>`,
 * `placeholder`, `now`, `agenda`, `agenda-day-<date>`, `agenda-heading-<date>`, `empty`, `before`
 * and `after` (buttons around the Root). The status region is the Root's last element child.
 */
export const Scheduler = (SchedulerModule as Record<string, any>).Scheduler
export const ported = Scheduler != null

export type SchedulerView = 'day' | 'week' | 'workWeek' | 'month' | 'agenda'

export interface SchedulerEvent {
  id: string
  title: string
  start: string
  end: string
  allDay?: boolean
  readOnly?: boolean
  disabled?: boolean
  data?: unknown
}

export interface SchedulerRange {
  start: string
  end: string
}

export interface SchedulerActions {
  next(): void
  previous(): void
  today(): void
  goTo(date: string): void
  setView(view: SchedulerView): void
  moveEvent(id: string, start: string, end: string): void
  selectRange(range: SchedulerRange): void
  clearSelection(): void
  scrollToTime(time: string): void
  focusEvent(id: string): void
}

export type ActionsRef = { current: SchedulerActions | null }

/** A Tuesday. */
export const TODAY = '2026-11-10'
export const NOW = '2026-11-10T09:10'
/** The days of `Week` (en-US, Sunday first). */
export const WEEK_DAYS = [
  '2026-11-08',
  '2026-11-09',
  '2026-11-10',
  '2026-11-11',
  '2026-11-12',
  '2026-11-13',
  '2026-11-14',
]
/** The window of `Week`: twelve 30-minute rows. */
export const MIN_TIME = '08:00'
export const MAX_TIME = '14:00'
export const ROW_TIMES = Array.from({ length: 12 }, (_, index) => {
  const minutes = 8 * 60 + index * 30
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
})

/**
 * `Week`'s events on Tuesday, November 10: Design review (09:00 to 10:30) overlaps Standup (09:30
 * to 10:00); Sync (10:00 to 10:30) touches Standup's end and overlaps Design review; Lunch (12:00 to
 * 13:00) overlaps nothing. Gym (Monday 08:00 to 09:00) ended before `NOW`. Team offsite is all day on
 * Thursday, November 12 (`end` exclusive).
 */
export const WEEK_EVENTS: SchedulerEvent[] = [
  { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'sync', title: 'Sync', start: '2026-11-10T10:00', end: '2026-11-10T10:30' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
]

/** The layout the core packing gives `WEEK_EVENTS` (row 33): offset and span in 30-minute slots. */
export const WEEK_LAYOUT = {
  design: { column: 0, columns: 2, offset: 0, span: 3 },
  standup: { column: 1, columns: 2, offset: 0, span: 1 },
  sync: { column: 1, columns: 2, offset: 0, span: 1 },
  lunch: { column: 0, columns: 1, offset: 0, span: 2 },
  gym: { column: 0, columns: 1, offset: 0, span: 2 },
}

/** The CSS a browser run needs: 100 × 20 px slots, events and handles placed by the variables. */
export const CSS = `
.sched-grid { display: block; width: 760px; font: 12px/1 sans-serif; }
.sched-grid.scroll { height: 140px; overflow: auto; }
.sched-row { display: flex; }
.sched-corner, .sched-rowheader { flex: none; width: 60px; height: 20px; overflow: hidden; }
.sched-header { flex: none; width: 100px; height: 20px; overflow: hidden; }
.sched-slot { position: relative; flex: none; width: 100px; height: 20px; box-sizing: border-box; }
.sched-cell { position: relative; flex: none; width: 100px; height: 60px; box-sizing: border-box; }
.event {
  position: absolute; box-sizing: border-box; overflow: hidden; z-index: 1;
  top: calc(var(--scheduler-event-offset, 0) * 100%);
  height: calc(var(--scheduler-event-span, 1) * 100%);
  left: calc(var(--scheduler-event-column, 0) / var(--scheduler-event-columns, 1) * 100%);
  width: calc(100% / var(--scheduler-event-columns, 1));
}
.sched-cell .event { position: static; height: 16px; width: auto; }
.handle {
  position: absolute; box-sizing: border-box; padding: 0; margin: 0; border: 0; z-index: 2;
  left: calc(var(--scheduler-event-column, 0) / var(--scheduler-event-columns, 1) * 100%);
  width: calc(100% / var(--scheduler-event-columns, 1));
  height: 4px;
}
.handle.move { width: 10px; height: 8px; margin-left: 2px; top: calc(var(--scheduler-event-offset, 0) * 100% + 6px); }
.handle.resize-start { top: calc(var(--scheduler-event-offset, 0) * 100%); }
.handle.resize-end {
  top: calc((var(--scheduler-event-offset, 0) + var(--scheduler-event-span, 1)) * 100% - 4px);
}
.placeholder {
  position: absolute; left: 0; width: 100%; pointer-events: none;
  top: calc(var(--scheduler-event-offset, 0) * 100%);
  height: calc(var(--scheduler-event-span, 1) * 100%);
}
.now {
  position: absolute; left: 0; width: 100%; height: 1px; pointer-events: none;
  top: calc(var(--scheduler-now-offset) * var(--scheduler-slot-count) * 100%);
}
`

/**
 * Adds `CSS` to the document for the suite, as the Virtualizer's fixtures do. A `<style>` in the
 * rendered tree would be raw text that Svelte's test tree hydrates with comments inside it.
 */
export function useFixtureStyles() {
  let sheet: HTMLStyleElement | null = null
  beforeAll(() => {
    sheet = document.createElement('style')
    sheet.textContent = CSS
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet?.remove()
  })
}

export interface SchedulerProps {
  rootProps?: Record<string, any>
  gridProps?: Record<string, any>
  eventProps?: Record<string, any>
  /** Props of one Slot, by its `start` or `date`. */
  slotProps?: Record<string, Record<string, any>>
  /** The Event's content; its title by default. */
  eventContent?: (event: SchedulerEvent) => React.ReactNode
  onAction?: (event: SchedulerEvent, eventDetails: any) => void
  events?: SchedulerEvent[]
  /** Leaves out the MoveHandle and the ResizeHandles. */
  noHandles?: boolean
  /** Leaves out the Heading. */
  noHeading?: boolean
  /** The PrevButton's and the NextButton's content is an icon; the TodayButton's its text. */
  noNav?: boolean
  /** The Grid is a 140 px scroll container. */
  scroll?: boolean
  /** Events a month cell draws before its MoreButton. */
  perCell?: number
  /** Leaves out "Before" and "After". */
  bare?: boolean
  /** Which model the app maps; from `rootProps.view` or `defaultView` when not given. */
  layout?: 'grid' | 'agenda'
}

const icon = (
  <svg aria-hidden="true" viewBox="0 0 10 10" width="10" height="10">
    <path d="M0 0L10 10" />
  </svg>
)

/** The Root with every part, mapping the model of its view. */
export function SchedulerFixture(props: SchedulerProps) {
  const { rootProps = {}, events = WEEK_EVENTS, bare = false } = props
  const view = rootProps.view ?? rootProps.defaultView ?? 'week'
  const layout = props.layout ?? (view === 'agenda' ? 'agenda' : 'grid')
  const root = (
    <Scheduler.Root
      data-testid="root"
      locale="en-US"
      today={TODAY}
      now={NOW}
      defaultDate={TODAY}
      minTime={MIN_TIME}
      maxTime={MAX_TIME}
      events={events}
      {...rootProps}
    >
      {props.noHeading ? null : <Scheduler.Heading data-testid="heading" />}
      {props.noNav ? null : (
        <div>
          <Scheduler.PrevButton data-testid="prev">{icon}</Scheduler.PrevButton>
          <Scheduler.TodayButton data-testid="today">Today</Scheduler.TodayButton>
          <Scheduler.NextButton data-testid="next">{icon}</Scheduler.NextButton>
        </div>
      )}
      {layout === 'agenda' ? (
        <AgendaMap {...props} events={events} />
      ) : (
        <GridMap {...props} events={events} />
      )}
    </Scheduler.Root>
  )
  if (bare) {
    return <div>{root}</div>
  }
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      {root}
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

function Segment(props: SchedulerProps & { segment: any; events: SchedulerEvent[] }) {
  const { segment, events } = props
  const event = events.find((entry) => entry.id === segment.id)!
  const common = { event, segment, 'data-date': segment.date }
  return (
    <React.Fragment>
      <Scheduler.Event
        {...common}
        className="event"
        data-testid={`event-${segment.id}`}
        onAction={props.onAction ? (details: any) => props.onAction!(event, details) : undefined}
        {...props.eventProps}
      >
        {props.eventContent ? props.eventContent(event) : event.title}
      </Scheduler.Event>
      {props.noHandles ? null : (
        <Scheduler.MoveHandle
          {...common}
          className="handle move"
          data-testid={`move-${segment.id}`}
        />
      )}
      {props.noHandles || segment.allDay ? null : (
        <Scheduler.ResizeHandle
          {...common}
          edge="start"
          className="handle resize-start"
          data-testid={`resize-start-${segment.id}`}
        />
      )}
      {props.noHandles || segment.allDay ? null : (
        <Scheduler.ResizeHandle
          {...common}
          edge="end"
          className="handle resize-end"
          data-testid={`resize-end-${segment.id}`}
        />
      )}
    </React.Fragment>
  )
}

function PlaceholderIn(props: { grid: any; slot: string }) {
  return props.grid.placeholder?.slot === props.slot ? (
    <Scheduler.Placeholder className="placeholder" data-testid="placeholder" />
  ) : null
}

function GridMap(props: SchedulerProps & { events: SchedulerEvent[] }) {
  const gridClass = props.scroll ? 'sched-grid scroll' : 'sched-grid'
  return (
    <Scheduler.Grid data-testid="grid" className={gridClass} {...props.gridProps}>
      {(grid: any) =>
        grid.view === 'month' ? (
          <MonthMap {...props} grid={grid} />
        ) : (
          <React.Fragment>
            <Scheduler.GridHeader data-testid="header">
              <Scheduler.GridRow className="sched-row">
                <Scheduler.HeaderCell className="sched-corner" data-testid="corner" />
                {grid.days.map((day: any) => (
                  <Scheduler.HeaderCell
                    key={day.date}
                    date={day.date}
                    className="sched-header"
                    data-testid={`header-${day.date}`}
                  />
                ))}
              </Scheduler.GridRow>
              <Scheduler.GridRow className="sched-row">
                <Scheduler.RowHeader className="sched-rowheader" data-testid="all-day-header" />
                {grid.allDay.map((cell: any) => (
                  <Scheduler.Slot
                    key={cell.date}
                    date={cell.date}
                    className="sched-slot"
                    data-testid={`all-day-${cell.date}`}
                    {...props.slotProps?.[cell.date]}
                  >
                    {cell.events.map((segment: any, index: number) => (
                      <Segment
                        key={`${segment.id}@${segment.date}@${index}`}
                        {...props}
                        segment={segment}
                      />
                    ))}
                    <PlaceholderIn grid={grid} slot={cell.date} />
                  </Scheduler.Slot>
                ))}
              </Scheduler.GridRow>
            </Scheduler.GridHeader>
            <Scheduler.GridBody data-testid="body">
              {grid.rows.map((row: any, rowIndex: number) => (
                <Scheduler.GridRow key={row.time} className="sched-row">
                  <Scheduler.RowHeader
                    time={row.hourStart ? row.time : undefined}
                    className="sched-rowheader"
                    data-testid={`row-header-${row.time}`}
                  />
                  {row.slots.map((slot: any, dayIndex: number) => (
                    <Scheduler.Slot
                      key={slot.start}
                      start={slot.start}
                      className="sched-slot"
                      data-testid={`slot-${slot.start}`}
                      {...props.slotProps?.[slot.start]}
                    >
                      {slot.events.map((segment: any, index: number) => (
                        <Segment
                          key={`${segment.id}@${segment.date}@${index}`}
                          {...props}
                          segment={segment}
                        />
                      ))}
                      <PlaceholderIn grid={grid} slot={slot.start} />
                      {rowIndex === 0 && grid.now && grid.now.date === grid.days[dayIndex].date ? (
                        <Scheduler.NowIndicator className="now" data-testid="now" />
                      ) : null}
                    </Scheduler.Slot>
                  ))}
                </Scheduler.GridRow>
              ))}
            </Scheduler.GridBody>
          </React.Fragment>
        )
      }
    </Scheduler.Grid>
  )
}

function MonthMap(props: SchedulerProps & { events: SchedulerEvent[]; grid: any }) {
  const { grid } = props
  const perCell = props.perCell ?? 2
  return (
    <React.Fragment>
      <Scheduler.GridHeader data-testid="header">
        <Scheduler.GridRow className="sched-row">
          {grid.weekdays.map((weekday: any) => (
            <Scheduler.HeaderCell
              key={weekday.index}
              weekday={weekday.index}
              className="sched-header"
              data-testid={`weekday-${weekday.index}`}
            />
          ))}
        </Scheduler.GridRow>
      </Scheduler.GridHeader>
      <Scheduler.GridBody data-testid="body">
        {grid.weeks.map((week: any) => (
          <Scheduler.GridRow key={week.days[0].date} className="sched-row">
            {week.days.map((day: any) => (
              <Scheduler.Slot
                key={day.date}
                date={day.date}
                className="sched-cell"
                data-testid={`cell-${day.date}`}
                {...props.slotProps?.[day.date]}
              >
                {day.events.slice(0, perCell).map((segment: any, index: number) => (
                  <Segment
                    key={`${segment.id}@${segment.date}@${index}`}
                    {...props}
                    noHandles
                    segment={segment}
                  />
                ))}
                {day.events.length > perCell ? (
                  <Scheduler.MoreButton
                    date={day.date}
                    count={day.events.length - perCell}
                    data-testid={`more-${day.date}`}
                  >
                    {`+${day.events.length - perCell}`}
                  </Scheduler.MoreButton>
                ) : null}
                <PlaceholderIn grid={grid} slot={day.date} />
              </Scheduler.Slot>
            ))}
          </Scheduler.GridRow>
        ))}
      </Scheduler.GridBody>
    </React.Fragment>
  )
}

function AgendaMap(props: SchedulerProps & { events: SchedulerEvent[] }) {
  return (
    <Scheduler.Agenda data-testid="agenda">
      {(agenda: any) => (
        <React.Fragment>
          {agenda.days.map((day: any) => (
            <Scheduler.AgendaDay
              key={day.date}
              date={day.date}
              data-testid={`agenda-day-${day.date}`}
            >
              <Scheduler.AgendaHeading data-testid={`agenda-heading-${day.date}`} />
              {day.events.map((segment: any, index: number) => (
                <Segment
                  key={`${segment.id}@${segment.date}@${index}`}
                  {...props}
                  noHandles
                  segment={segment}
                />
              ))}
            </Scheduler.AgendaDay>
          ))}
          <Scheduler.Empty data-testid="empty">No events</Scheduler.Empty>
        </React.Fragment>
      )}
    </Scheduler.Agenda>
  )
}

// ---------------------------------------------------------------------------------------------
// Fixtures of the plan

/** Week of November 8 to 14, 08:00 to 14:00, `WEEK_EVENTS`. */
export function Week(props: SchedulerProps) {
  return <SchedulerFixture {...props} />
}

/** The decisions' rendered markup: `day`, 09:00 to 10:00, one event (Standup 09:30 to 10:00). */
export function Day(props: SchedulerProps) {
  return (
    <SchedulerFixture
      events={[WEEK_EVENTS[2]]}
      {...props}
      rootProps={{ defaultView: 'day', minTime: '09:00', maxTime: '10:00', ...props.rootProps }}
    />
  )
}

export function WorkWeek(props: SchedulerProps) {
  return <SchedulerFixture {...props} rootProps={{ defaultView: 'workWeek', ...props.rootProps }} />
}

/**
 * November 2026, `month`: four timed events on the 10th (two drawn, a MoreButton for two), Team
 * offsite on the 12th.
 */
export const MONTH_EVENTS: SchedulerEvent[] = [
  { id: 'm1', title: 'One', start: '2026-11-10T09:00', end: '2026-11-10T09:30' },
  { id: 'm2', title: 'Two', start: '2026-11-10T10:00', end: '2026-11-10T10:30' },
  { id: 'm3', title: 'Three', start: '2026-11-10T11:00', end: '2026-11-10T11:30' },
  { id: 'm4', title: 'Four', start: '2026-11-10T12:00', end: '2026-11-10T12:30' },
  WEEK_EVENTS[5],
]

export function Month(props: SchedulerProps) {
  return (
    <SchedulerFixture
      events={MONTH_EVENTS}
      {...props}
      rootProps={{ defaultView: 'month', ...props.rootProps }}
    />
  )
}

/**
 * `agenda` from November 10, seven days: Standup on the 10th, Team offsite on the 12th, Brunch on
 * the 14th; the 11th, 13th, 15th and 16th are empty.
 */
export const AGENDA_EVENTS: SchedulerEvent[] = [
  WEEK_EVENTS[2],
  WEEK_EVENTS[5],
  { id: 'brunch', title: 'Brunch', start: '2026-11-14T11:00', end: '2026-11-14T12:00' },
]

export function Agenda(props: SchedulerProps) {
  return (
    <SchedulerFixture
      events={AGENDA_EVENTS}
      {...props}
      rootProps={{ defaultView: 'agenda', ...props.rootProps }}
    />
  )
}

export interface ControlledProps extends SchedulerProps {
  initialView?: SchedulerView
  initialDate?: string
  initialValue?: SchedulerRange | null
  initialEvents?: SchedulerEvent[]
  /** Never applies a change: the props stay as they are. */
  frozen?: boolean
  /** Turns an accepted event change into the one the app stores (an app moving it elsewhere). */
  transform?: (change: any) => { start: string; end: string }
}

/**
 * `view`, `date`, `value` and `events` from state. Each change goes to the spies in `rootProps`
 * first, then into state unless `frozen` or canceled. Buttons after the Root set the view to `day`
 * (`set-day`), the date to December 1 (`set-date`) and clear the value (`set-null`).
 */
export function Controlled(props: ControlledProps) {
  const {
    initialView = 'week',
    initialDate = TODAY,
    initialValue = null,
    initialEvents = WEEK_EVENTS,
    frozen,
    transform,
  } = props
  const [view, setView] = React.useState<SchedulerView>(initialView)
  const [date, setDate] = React.useState(initialDate)
  const [value, setValue] = React.useState<SchedulerRange | null>(initialValue)
  const [events, setEvents] = React.useState(initialEvents)
  const rootProps = props.rootProps ?? {}
  return (
    <div>
      <SchedulerFixture
        {...props}
        events={events}
        layout={view === 'agenda' ? 'agenda' : 'grid'}
        rootProps={{
          ...rootProps,
          view,
          date,
          value,
          onViewChange(next: SchedulerView, details: any) {
            rootProps.onViewChange?.(next, details)
            if (!frozen && !details.isCanceled) {
              setView(next)
            }
          },
          onDateChange(next: string, details: any) {
            rootProps.onDateChange?.(next, details)
            if (!frozen && !details.isCanceled) {
              setDate(next)
            }
          },
          onValueChange(next: SchedulerRange | null, details: any) {
            rootProps.onValueChange?.(next, details)
            if (!frozen && !details.isCanceled) {
              setValue(next)
            }
          },
          onEventChange(change: any, details: any) {
            rootProps.onEventChange?.(change, details)
            if (!frozen && !details.isCanceled) {
              const next = transform ? transform(change) : { start: change.start, end: change.end }
              setEvents((current: SchedulerEvent[]) =>
                current.map((entry) => (entry.id === change.id ? { ...entry, ...next } : entry)),
              )
            }
          },
        }}
      />
      <button type="button" data-testid="set-day" onClick={() => setView('day')}>
        Set day
      </button>
      <button type="button" data-testid="set-date" onClick={() => setDate('2026-12-01')}>
        Set date
      </button>
      <button type="button" data-testid="set-null" onClick={() => setValue(null)}>
        Clear value
      </button>
    </div>
  )
}

/** Late shift, Tuesday 22:00 to Wednesday 02:00, in a full-day week of 60-minute slots. */
export const OVERNIGHT_EVENT: SchedulerEvent = {
  id: 'late',
  title: 'Late shift',
  start: '2026-11-10T22:00',
  end: '2026-11-11T02:00',
}

export function Overnight(props: SchedulerProps) {
  return (
    <SchedulerFixture
      events={[OVERNIGHT_EVENT]}
      noHandles
      {...props}
      rootProps={{ minTime: '00:00', maxTime: '24:00', slotDuration: 60, ...props.rootProps }}
    />
  )
}

/**
 * `day`, 08:00 to 18:00: Early shift 06:00 to 09:00 (clipped at the start), Dawn run 05:00 to
 * 06:00 (wholly before the window), Ping a zero-length event at 11:00.
 */
export const WINDOW_EVENTS: SchedulerEvent[] = [
  { id: 'early', title: 'Early shift', start: '2026-11-10T06:00', end: '2026-11-10T09:00' },
  { id: 'dawn', title: 'Dawn run', start: '2026-11-10T05:00', end: '2026-11-10T06:00' },
  { id: 'ping', title: 'Ping', start: '2026-11-10T11:00', end: '2026-11-10T11:00' },
]

export function Window(props: SchedulerProps) {
  return (
    <SchedulerFixture
      events={WINDOW_EVENTS}
      noHandles
      {...props}
      rootProps={{ defaultView: 'day', minTime: '08:00', maxTime: '18:00', ...props.rootProps }}
    />
  )
}

/** Timed slots from 12:00 to 13:00 are unavailable; all-day cells never are. */
export const isLunch = (start: string) => {
  const time = start.slice(11)
  return time >= '12:00' && time < '13:00'
}

/** `Week` with lunch hours unavailable and Focus time (Tuesday 10:30 to 11:30) instead of Lunch. */
export const UNAVAILABLE_EVENTS: SchedulerEvent[] = [
  WEEK_EVENTS[2],
  { id: 'focus', title: 'Focus time', start: '2026-11-10T10:30', end: '2026-11-10T11:30' },
]

export function Unavailable(props: SchedulerProps) {
  return (
    <SchedulerFixture
      events={UNAVAILABLE_EVENTS}
      {...props}
      rootProps={{ isSlotUnavailable: isLunch, ...props.rootProps }}
    />
  )
}

export function ReadOnly(props: SchedulerProps) {
  return <SchedulerFixture {...props} rootProps={{ readOnly: true, ...props.rootProps }} />
}

export function Disabled(props: SchedulerProps) {
  return <SchedulerFixture {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

export function Rtl(props: SchedulerProps) {
  return (
    <DirectionProvider direction="rtl">
      <SchedulerFixture {...props} />
    </DirectionProvider>
  )
}

/** A Scheduler in the Popup of an open modal Dialog. */
export function InDialog(props: SchedulerProps) {
  return (
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog-popup">
          <Dialog.Title>Plan</Dialog.Title>
          <SchedulerFixture bare {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function NoHeading(props: SchedulerProps) {
  return <SchedulerFixture noHeading {...props} />
}

/** No `today` and no `now`: they are read after mount. */
export function Server(props: SchedulerProps) {
  return (
    <SchedulerFixture
      {...props}
      rootProps={{ today: undefined, now: undefined, timeZone: 'UTC', ...props.rootProps }}
    />
  )
}

/** A full week of 15-minute slots: 96 rows, 672 slots. */
export function Big(props: SchedulerProps) {
  return (
    <SchedulerFixture
      noHandles
      {...props}
      rootProps={{
        minTime: '00:00',
        maxTime: '24:00',
        slotDuration: 15,
        snapDuration: 15,
        ...props.rootProps,
      }}
    />
  )
}

// ---------------------------------------------------------------------------------------------
// Queries

const byId = (name: string) => screen.getByTestId(name)

export const root = () => byId('root')
export const heading = () => byId('heading')
export const grid = () => byId('grid')
export const prevButton = () => byId('prev')
export const nextButton = () => byId('next')
export const todayButton = () => byId('today')
export const slot = (start: string) => byId(`slot-${start}`)
export const querySlot = (start: string) => screen.queryByTestId(`slot-${start}`)
export const allDay = (date: string) => byId(`all-day-${date}`)
export const cell = (date: string) => byId(`cell-${date}`)
export const header = (date: string) => byId(`header-${date}`)
export const rowHeader = (time: string) => byId(`row-header-${time}`)
export const event = (id: string) => byId(`event-${id}`)
export const queryEvent = (id: string) => screen.queryByTestId(`event-${id}`)
export const segments = (id: string) => screen.queryAllByTestId(`event-${id}`)
export const moveHandle = (id: string) => byId(`move-${id}`)
export const resizeStart = (id: string) => byId(`resize-start-${id}`)
export const resizeEnd = (id: string) => byId(`resize-end-${id}`)
export const placeholder = () => screen.queryByTestId('placeholder')
export const nowIndicator = () => screen.queryByTestId('now')
export const before = () => byId('before')
export const after = () => byId('after')

/** The status region: the Root's last element child. */
export const statusRegion = () => root().lastElementChild as HTMLElement
export const status = () => statusRegion().textContent ?? ''

export const gridcells = () => Array.from(grid().querySelectorAll<HTMLElement>('[role="gridcell"]'))
/** The test ids of the cells with `tabindex="0"`. */
export const tabStops = () =>
  gridcells()
    .filter((element) => element.getAttribute('tabindex') === '0')
    .map((element) => element.dataset.testid)
/** The test ids of the days the header shows. */
export const headerDays = () =>
  Array.from(grid().querySelectorAll<HTMLElement>('[data-testid^="header-"]')).map((element) =>
    element.dataset.testid!.slice('header-'.length),
  )
export const previewSlots = () =>
  gridcells()
    .filter((element) => element.hasAttribute('data-preview'))
    .map((element) => element.dataset.testid)
export const selectedSlots = () =>
  gridcells()
    .filter((element) => element.hasAttribute('data-selected'))
    .map((element) => element.dataset.testid)

/** The test id of the Slot that holds the Placeholder. */
export const placeholderSlot = () =>
  (placeholder()?.closest('[role="gridcell"]') as HTMLElement | null)?.dataset.testid

/** A CSS variable of an element as a number (`NaN` when absent). */
export const cssNumber = (element: Element, name: string) => {
  const value = (element as HTMLElement).style.getPropertyValue(name).trim()
  return value === '' ? NaN : Number.parseFloat(value)
}

/** The four layout variables of an Event, a handle or the Placeholder. */
export const layoutOf = (element: Element) => ({
  column: cssNumber(element, '--scheduler-event-column'),
  columns: cssNumber(element, '--scheduler-event-columns'),
  offset: cssNumber(element, '--scheduler-event-offset'),
  span: cssNumber(element, '--scheduler-event-span'),
})

/** Values of a spy's calls (first argument). */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
/** Reasons of a spy's calls (`eventDetails.reason`). */
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1]?.reason)

// ---------------------------------------------------------------------------------------------
// Texts, formatted as the component formats them (en-US, the runtime's ICU)

const utc = (date: string, time = '00:00') => {
  const [year, month, day] = date.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  return Date.UTC(year, month - 1, day, hours, minutes)
}
const format = (options: Intl.DateTimeFormatOptions, locale = 'en-US') =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })

/** `9:30 AM`. */
export const timeText = (time: string) =>
  format({ hour: 'numeric', minute: '2-digit' }).format(utc('2026-11-10', time))
/** `Tuesday, November 10`. */
export const dayText = (date: string) =>
  format({ weekday: 'long', month: 'long', day: 'numeric' }).format(utc(date))
/** `Tuesday, November 10, 2026`. */
export const fullDateText = (date: string) =>
  format({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(utc(date))
/** `November 8 – 14, 2026`: the Heading of a range of days (`end` inclusive). */
export const rangeText = (start: string, end: string) =>
  format({ month: 'long', day: 'numeric', year: 'numeric' })
    .formatRange(utc(start), utc(end))
    .replace(/[\u2009\u202f]/g, ' ')
/** `November 2026`. */
export const monthText = (date: string) =>
  format({ month: 'long', year: 'numeric' }).format(utc(date))
/** The name of a timed slot: `Tuesday, November 10, 9:30 AM`. */
export const slotName = (start: string) =>
  `${dayText(start.slice(0, 10))}, ${timeText(start.slice(11))}`
/** The name of a timed one-day event: `Standup, 9:30 AM to 10:00 AM, Tuesday, November 10, 2026`. */
export const eventName = (entry: SchedulerEvent) =>
  `${entry.title}, ${timeText(entry.start.slice(11))} to ${timeText(entry.end.slice(11))}, ` +
  fullDateText(entry.start.slice(0, 10))

// ---------------------------------------------------------------------------------------------
// Time

export async function realWait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}

/** Lets the adapter's update and the controller's microtasks and frame run. */
export async function settle() {
  await realWait(0)
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve())
    })
  })
  await realWait(0)
}

/** Advances faked timers (`vi.useFakeTimers`) inside `act`. */
export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

// ---------------------------------------------------------------------------------------------
// Keys

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/**
 * A `keydown` on the focused element (or `target`, focused first, since a browser sends keys to
 * the focused element only); `true` when nothing called `preventDefault()`.
 */
export async function keyDown(key: string, init: Record<string, any> = {}, target?: HTMLElement) {
  if (target && target !== document.activeElement) {
    await focus(target)
  }
  return fireEvent.keyDown(target ?? (document.activeElement as HTMLElement), { key, ...init })
}

/**
 * `keydown` then `keyup`; returns the `keydown`'s `dispatchEvent` result. The `keyup` goes to
 * the element focused after the `keydown`, as in a browser, since a key may move focus.
 */
export async function pressKey(key: string, init: Record<string, any> = {}, target?: HTMLElement) {
  const element = target ?? (document.activeElement as HTMLElement)
  const notPrevented = await keyDown(key, init, element)
  fireEvent.keyUp((document.activeElement as HTMLElement | null) ?? element, { key, ...init })
  return notPrevented
}

/** Focuses a handle and picks it up with Enter. */
export async function pickUp(handle: HTMLElement) {
  await focus(handle)
  await pressKey('Enter')
}

// ---------------------------------------------------------------------------------------------
// Pointer gestures: synthetic pointer events with stubbed capture, as Floating Panel's.

function patch(target: object, key: string, descriptor: PropertyDescriptor) {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, ...descriptor })
  return () => {
    if (previous) {
      Object.defineProperty(target, key, previous)
    } else {
      Reflect.deleteProperty(target, key)
    }
  }
}

/**
 * Synthetic pointer events have no active pointer to capture, so the capture methods are replaced
 * by spies; moves and the release are fired on the pressed element, where capture sends them.
 */
export function stubPointerCapture() {
  const set = vi.fn()
  const restore = [
    patch(Element.prototype, 'setPointerCapture', { writable: true, value: set }),
    patch(Element.prototype, 'hasPointerCapture', { writable: true, value: vi.fn(() => false) }),
    patch(Element.prototype, 'releasePointerCapture', { writable: true, value: vi.fn() }),
  ]
  return {
    setPointerCapture: set,
    restore: () => restore.forEach((undo) => undo()),
  }
}

export const MOUSE = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0 }
export const TOUCH = { pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0 }
export const SECOND = { pointerType: 'touch', pointerId: 12, isPrimary: false, button: 0 }

let clock = 100

/** The centre of an element, in client coordinates. */
export function centreOf(element: Element) {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

let heldFrames = 0
const deferredFrames = new Map<number, FrameRequestCallback>()
type FrameGate = { request: typeof requestAnimationFrame; cancel: typeof cancelAnimationFrame }
let frameGate: FrameGate | null = null

function closeFrameGate() {
  if (!frameGate || heldFrames > 0 || deferredFrames.size > 0) {
    return
  }
  window.requestAnimationFrame = frameGate.request
  window.cancelAnimationFrame = frameGate.cancel
  frameGate = null
}

/**
 * Fires one pointer step inside `act` with animation frames held until the next frame. `act` can
 * yield to the event loop, and a frame landing mid-step ran the drag's auto-scroll before the test
 * read what the step did (BN-600).
 */
async function pointerStep<T>(fire: () => T) {
  if (!frameGate) {
    const gate = {
      request: window.requestAnimationFrame,
      cancel: window.cancelAnimationFrame,
    }
    frameGate = gate
    window.requestAnimationFrame = (callback) => {
      const id = gate.request.call(window, (time) => {
        if (heldFrames > 0) {
          deferredFrames.set(id, callback)
        } else {
          callback(time)
        }
      })
      return id
    }
    window.cancelAnimationFrame = (id) => {
      deferredFrames.delete(id)
      gate.cancel.call(window, id)
    }
  }
  const gate = frameGate
  heldFrames += 1
  try {
    return await act(fire)
  } finally {
    heldFrames -= 1
    if (heldFrames === 0 && deferredFrames.size > 0) {
      gate.request.call(window, (time) => {
        for (const [id, callback] of deferredFrames) {
          if (deferredFrames.delete(id)) {
            callback(time)
          }
        }
        closeFrameGate()
      })
    } else {
      closeFrameGate()
    }
  }
}

/**
 * Presses `target` at its centre (or `at`) and returns `move(dx, dy)`, `moveTo(element)`,
 * `release()` and `cancel()`, each fired on `target` with the pointer `init`.
 */
export async function press(
  target: Element,
  pointer: Record<string, any> = MOUSE,
  at?: { clientX: number; clientY: number },
) {
  const start = at ?? centreOf(target)
  const last = { ...start }
  clock += 1000
  const notPrevented = await pointerStep(() =>
    firePointer.down(target, { ...pointer, buttons: 1, ...start, timeStamp: clock }),
  )
  const moveBy = async (dx: number, dy: number) => {
    clock += 16
    last.clientX = start.clientX + dx
    last.clientY = start.clientY + dy
    await pointerStep(() => {
      firePointer.move(target, { ...pointer, buttons: 1, ...last, timeStamp: clock })
    })
  }
  return {
    notPrevented,
    move: moveBy,
    async moveTo(element: Element) {
      const centre = centreOf(element)
      await moveBy(centre.clientX - start.clientX, centre.clientY - start.clientY)
    },
    async release() {
      clock += 16
      await pointerStep(() => {
        firePointer.up(target, { ...pointer, buttons: 0, ...last, timeStamp: clock })
      })
    },
    async cancel() {
      await pointerStep(() => {
        fireEvent.pointerCancel(target, { ...pointer, ...last })
      })
    },
  }
}

/** Presses, moves by (dx, dy) and releases. */
export async function dragBy(target: Element, dx: number, dy: number, pointer = MOUSE) {
  const gesture = await press(target, pointer)
  await gesture.move(dx, dy)
  await gesture.release()
}

/**
 * A cancelable `touchmove` on `target`; `true` when nothing called `preventDefault()`. Desktop
 * Firefox has no `Touch` and WebKit's constructor is illegal: there it is a plain cancelable event
 * of the same type, which is all the controller reads.
 */
export function touchMove(target: Element) {
  const init = { bubbles: true, cancelable: true }
  let event: Event
  try {
    const touch = new Touch({ identifier: 7, target, ...centreOf(target) })
    event = new TouchEvent('touchmove', {
      ...init,
      touches: [touch],
      targetTouches: [touch],
      changedTouches: [touch],
    })
  } catch {
    event = new Event('touchmove', init)
  }
  return target.dispatchEvent(event)
}
