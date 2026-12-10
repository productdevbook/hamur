import { Component, signal, viewChild } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Scheduler } from '../src/scheduler'
import type { SchedulerEventData, SchedulerView } from '../src/scheduler'
import { flush, render, screen, waitFor } from './helpers'

const EVENTS: SchedulerEventData[] = [
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T10:30', end: '2026-11-10T11:00' },
  { id: 'offsite', title: 'Offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
]

const GRID = `
  <div hamurSchedulerGrid #grid="hamurSchedulerGrid" aria-label="Calendar" data-testid="grid">
    <ng-template hamurSchedulerGridContent let-data>
      <div hamurSchedulerGridHeader data-testid="header">
        <div hamurSchedulerGridRow data-testid="header-row">
          <div hamurSchedulerRowHeader data-testid="corner"></div>
          @for (day of data.days; track day.date) {
            <div hamurSchedulerHeaderCell [date]="day.date" [attr.data-testid]="'header-' + day.date"></div>
          }
        </div>
        <div hamurSchedulerGridRow>
          <div hamurSchedulerRowHeader data-testid="all-day-header"></div>
          @for (cell of data.allDay; track cell.date) {
            <div hamurSchedulerSlot [date]="cell.date" [attr.data-testid]="'all-day-' + cell.date">
              @for (segment of cell.events; track segment.id) {
                <div hamurSchedulerEvent [event]="eventOf(segment.id)" [segment]="segment" [attr.data-testid]="'event-' + segment.id">
                  {{ eventOf(segment.id).title }}
                </div>
              }
            </div>
          }
        </div>
      </div>
      <div hamurSchedulerGridBody data-testid="body">
        @for (row of data.rows; track row.time) {
          <div hamurSchedulerGridRow>
            <div hamurSchedulerRowHeader [time]="row.hourStart ? row.time : undefined" [attr.data-testid]="'row-header-' + row.time"></div>
            @for (slot of row.slots; track slot.start) {
              <div hamurSchedulerSlot [start]="slot.start" [attr.data-testid]="'slot-' + slot.start">
                @for (segment of slot.events; track segment.id) {
                  <div
                    hamurSchedulerEvent
                    [event]="eventOf(segment.id)"
                    [segment]="segment"
                    [attr.data-testid]="'event-' + segment.id"
                    (action)="actions.push($event)"
                  >
                    {{ eventOf(segment.id).title }}
                    <button hamurSchedulerMoveHandle [event]="eventOf(segment.id)" [segment]="segment" [attr.data-testid]="'move-' + segment.id"></button>
                    <button hamurSchedulerResizeHandle edge="end" [event]="eventOf(segment.id)" [segment]="segment" [attr.data-testid]="'resize-end-' + segment.id"></button>
                  </div>
                }
                @if (data.placeholder?.slot === slot.start) {
                  <div hamurSchedulerPlaceholder data-testid="placeholder"></div>
                }
                @if (data.now?.date === slot.start.slice(0, 10) && row.time === '09:00') {
                  <div hamurSchedulerNowIndicator data-testid="now"></div>
                }
              </div>
            }
          </div>
        }
      </div>
    </ng-template>
  </div>`

const scheduler = (attrs = '', inner = '') => `<div
  hamurSchedulerRoot
  today="2026-11-10"
  now="2026-11-10T09:10"
  minTime="09:00"
  maxTime="12:00"
  [events]="events"
  ${attrs}
  #root="hamurSchedulerRoot"
  data-testid="root"
>
  <h2 hamurSchedulerHeading data-testid="heading"></h2>
  <button hamurSchedulerPrevButton data-testid="prev"></button>
  <button hamurSchedulerTodayButton data-testid="today"></button>
  <button hamurSchedulerNextButton data-testid="next"></button>
  ${inner}
  ${GRID}
</div>`

class Data {
  readonly events = EVENTS
  actions: unknown[] = []
  eventOf = (id: string) => EVENTS.find((event) => event.id === id)!
}

describe('Scheduler idioms', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('exposes the Root, the Grid and the Agenda through exportAs', async () => {
    @Component({
      imports: [Scheduler],
      template: `<div
          hamurSchedulerRoot
          today="2026-11-10"
          view="agenda"
          #root="hamurSchedulerRoot"
          [events]="events"
        >
          <div hamurSchedulerAgenda #agenda="hamurSchedulerAgenda" aria-label="Agenda"></div>
        </div>
        <div hamurSchedulerRoot today="2026-11-10" #week="hamurSchedulerRoot" [events]="events">
          <div hamurSchedulerGrid #grid="hamurSchedulerGrid" aria-label="Week"></div>
        </div>
        <output data-testid="out"
          >{{ root.state().view }}|{{ agenda.data().days.length }}|{{ week.state().view }}|{{
            grid.data().days.length
          }}</output
        >`,
    })
    class Host extends Data {
      root = viewChild.required<any>('root')
    }
    const { component } = await render(Host)
    expect(component.root().controller).toBeDefined()
    expect(screen.getByTestId('out').textContent).toBe('agenda|7|week|7')
  })

  it('writes the group, the heading, the grid and its parts, with the status region last', async () => {
    class Host extends Data {}
    Component({ imports: [Scheduler], template: scheduler() })(Host)
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'group')
    expect(root).toHaveAttribute('data-view', 'week')
    expect(root).toHaveAttribute('aria-labelledby', screen.getByTestId('heading').id)
    expect(root.style.getPropertyValue('--scheduler-day-count')).toBe('7')
    expect(root.style.getPropertyValue('--scheduler-slot-count')).toBe('6')
    expect(screen.getByTestId('heading').textContent).toBe('November 8 – 14, 2026')
    expect(screen.getByTestId('heading')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByTestId('grid')).toHaveAttribute('role', 'grid')
    expect(screen.getByTestId('grid')).toHaveAttribute('aria-label', 'Calendar')
    expect(screen.getByTestId('grid')).not.toHaveAttribute('aria-labelledby')
    expect(screen.getByTestId('header')).toHaveAttribute('role', 'rowgroup')
    expect(screen.getByTestId('body')).toHaveAttribute('role', 'rowgroup')
    expect(screen.getByTestId('header-row')).toHaveAttribute('role', 'row')
    expect(screen.getByTestId('header-2026-11-10')).toHaveAttribute('role', 'columnheader')
    expect(screen.getByTestId('header-2026-11-10')).toHaveAttribute('data-today')
    expect(screen.getByTestId('header-2026-11-10')).toHaveAttribute('aria-current', 'date')
    expect(screen.getByTestId('header-2026-11-08')).toHaveAttribute('data-weekend')
    expect(screen.getByTestId('row-header-09:00')).toHaveAttribute('role', 'rowheader')
    expect(screen.getByTestId('row-header-09:00')).toHaveAttribute('data-hour')
    expect(screen.getByTestId('slot-2026-11-10T09:00')).toHaveAttribute('role', 'gridcell')
    expect(screen.getByTestId('slot-2026-11-10T09:00')).toHaveAttribute('data-today')
    expect(screen.getByTestId('now')).toHaveAttribute('aria-hidden', 'true')
    expect(root.lastElementChild).toHaveAttribute('role', 'status')
    expect(root.lastElementChild).toHaveAttribute('aria-live', 'polite')
  })

  it('names the Grid by the Heading unless it is named, and takes aria-labelledby', async () => {
    @Component({
      imports: [Scheduler],
      template: `<div hamurSchedulerRoot today="2026-11-10">
        <h2 hamurSchedulerHeading data-testid="heading"></h2>
        <div hamurSchedulerGrid data-testid="a"></div>
        <div hamurSchedulerGrid aria-labelledby="other" data-testid="b"></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute(
      'aria-labelledby',
      screen.getByTestId('heading').id,
    )
    expect(screen.getByTestId('b')).toHaveAttribute('aria-labelledby', 'other')
  })

  it('writes the template attributes, classes and styles on every part', async () => {
    const color = signal('red')
    @Component({
      imports: [Scheduler],
      template: `<div
        hamurSchedulerRoot
        today="2026-11-10"
        [events]="events"
        minTime="09:00"
        maxTime="10:00"
        class="r1"
        [class.r2]="true"
        data-extra="root"
        [attr.data-bound]="color()"
        [style.color]="color()"
        data-testid="root"
      >
        <h2 hamurSchedulerHeading class="h1" data-extra="heading" data-testid="heading"></h2>
        <button hamurSchedulerPrevButton class="p1" data-extra="prev" data-testid="prev"></button>
        <button hamurSchedulerNextButton class="n1" data-extra="next" data-testid="next"></button>
        <button
          hamurSchedulerTodayButton
          class="t1"
          data-extra="today"
          data-testid="today"
        ></button>
        <div
          hamurSchedulerGrid
          #grid="hamurSchedulerGrid"
          aria-label="G"
          class="g1"
          data-extra="grid"
          data-testid="grid"
        >
          <div hamurSchedulerGridHeader class="gh1" data-extra="gh" data-testid="gh">
            <div hamurSchedulerGridRow class="gr1" data-testid="gr">
              <div
                hamurSchedulerHeaderCell
                [date]="'2026-11-10'"
                class="hc1"
                data-extra="hc"
                data-testid="hc"
              ></div>
              <div
                hamurSchedulerRowHeader
                time="09:00"
                class="rh1"
                data-extra="rh"
                data-testid="rh"
              ></div>
            </div>
          </div>
          <div hamurSchedulerGridBody class="gb1" data-testid="gb">
            <div
              hamurSchedulerSlot
              start="2026-11-10T09:00"
              class="s1"
              data-extra="slot"
              data-testid="slot"
            >
              <div
                hamurSchedulerEvent
                [event]="events[0]"
                [segment]="grid.data().rows[0].slots[2].events[0]"
                class="e1"
                data-extra="event"
                data-testid="event"
              >
                <button
                  hamurSchedulerMoveHandle
                  [event]="events[0]"
                  [segment]="grid.data().rows[0].slots[2].events[0]"
                  class="mh1"
                  data-testid="move"
                ></button>
                <button
                  hamurSchedulerResizeHandle
                  edge="start"
                  [event]="events[0]"
                  [segment]="grid.data().rows[0].slots[2].events[0]"
                  class="rz1"
                  data-testid="resize"
                ></button>
              </div>
              <div hamurSchedulerPlaceholder class="ph1" data-testid="placeholder"></div>
              <div hamurSchedulerNowIndicator class="ni1" data-testid="now"></div>
              <button
                hamurSchedulerMoreButton
                date="2026-11-10"
                [count]="2"
                class="mb1"
                data-testid="more"
              ></button>
            </div>
          </div>
        </div>
      </div>`,
    })
    class Host extends Data {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('r1', 'r2')
    expect(root).toHaveAttribute('data-extra', 'root')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root.style.color).toBe('red')
    expect(screen.getByTestId('heading')).toHaveClass('h1')
    expect(screen.getByTestId('prev')).toHaveClass('p1')
    expect(screen.getByTestId('prev')).toHaveAttribute('data-extra', 'prev')
    expect(screen.getByTestId('next')).toHaveClass('n1')
    expect(screen.getByTestId('today')).toHaveClass('t1')
    expect(screen.getByTestId('grid')).toHaveClass('g1')
    expect(screen.getByTestId('grid')).toHaveAttribute('data-extra', 'grid')
    expect(screen.getByTestId('gh')).toHaveClass('gh1')
    expect(screen.getByTestId('gh')).toHaveAttribute('data-extra', 'gh')
    expect(screen.getByTestId('gr')).toHaveClass('gr1')
    expect(screen.getByTestId('gb')).toHaveClass('gb1')
    expect(screen.getByTestId('hc')).toHaveClass('hc1')
    expect(screen.getByTestId('hc')).toHaveAttribute('data-extra', 'hc')
    expect(screen.getByTestId('rh')).toHaveClass('rh1')
    expect(screen.getByTestId('slot')).toHaveClass('s1')
    expect(screen.getByTestId('slot')).toHaveAttribute('data-extra', 'slot')
    expect(screen.getByTestId('event')).toHaveClass('e1')
    expect(screen.getByTestId('event')).toHaveAttribute('data-extra', 'event')
    expect(screen.getByTestId('move')).toHaveClass('mh1')
    expect(screen.getByTestId('resize')).toHaveClass('rz1')
    expect(screen.getByTestId('placeholder')).toHaveClass('ph1')
    expect(screen.getByTestId('now')).toHaveClass('ni1')
    expect(screen.getByTestId('more')).toHaveClass('mb1')
    expect(screen.getByTestId('more')).toHaveAttribute('data-count', '2')
    color.set('blue')
    await flush()
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(root.style.color).toBe('blue')
  })

  it('takes the function forms of class and style with each part’s state', async () => {
    class Host extends Data {
      rootClass = (state: { view: string; selecting: boolean }) =>
        `view-${state.view} ${state.selecting ? 'selecting' : 'idle'}`
      rootStyle = (state: { disabled: boolean }) => ({ opacity: state.disabled ? '0.5' : '1' })
      headingClass = (state: { view: string }) => `heading-${state.view}`
      gridClass = (state: { view: string }) => `grid-${state.view}`
      gridStyle = (state: { readOnly: boolean }) => ({ opacity: state.readOnly ? '0.4' : '1' })
    }
    Component({
      imports: [Scheduler],
      template: scheduler('[className]="rootClass" [styleFn]="rootStyle"')
        .replace(
          '<h2 hamurSchedulerHeading data-testid="heading"></h2>',
          '<h2 hamurSchedulerHeading [className]="headingClass" data-testid="heading-fn"></h2>',
        )
        .replace(
          '<div hamurSchedulerGrid #grid="hamurSchedulerGrid" aria-label="Calendar" data-testid="grid">',
          '<div hamurSchedulerGrid #grid="hamurSchedulerGrid" aria-label="Calendar" data-testid="grid" [className]="gridClass" [styleFn]="gridStyle">',
        ),
    })(Host)
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('view-week', 'idle')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('heading-fn')).toHaveClass('heading-week')
    expect(screen.getByTestId('grid')).toHaveClass('grid-week')
    expect(screen.getByTestId('grid')).toHaveStyle({ opacity: '1' })
  })

  it('names the navigation buttons by their label, their text or the template, and navigates with reasons', async () => {
    @Component({
      imports: [Scheduler],
      template: `<div
        hamurSchedulerRoot
        today="2026-11-10"
        (dateChange)="
          dates.push([$event.value, $event.details.reason]); refuse && $event.details.cancel()
        "
      >
        <button hamurSchedulerPrevButton data-testid="prev"></button>
        <button hamurSchedulerNextButton data-testid="next">Later</button>
        <button hamurSchedulerTodayButton data-testid="today" aria-label="Back to now"></button>
        <h2 hamurSchedulerHeading data-testid="heading"></h2>
      </div>`,
    })
    class Host {
      dates: any[] = []
      refuse = true
    }
    const { user, component } = await render(Host)
    expect(screen.getByTestId('prev')).toHaveAttribute('aria-label', 'Previous week')
    expect(screen.getByTestId('next')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('today')).toHaveAttribute('aria-label', 'Back to now')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.dates).toEqual([['2026-11-17', 'next-press']])
    expect(screen.getByTestId('heading').textContent).toBe('November 8 – 14, 2026')
    component.refuse = false
    await user.click(screen.getByTestId('prev'))
    await flush()
    expect(component.dates.at(-1)).toEqual(['2026-11-03', 'previous-press'])
    expect(screen.getByTestId('heading').textContent).toBe('November 1 – 7, 2026')
    await user.click(screen.getByTestId('today'))
    await flush()
    expect(component.dates.at(-1)).toEqual(['2026-11-10', 'today-press'])
  })

  it('takes a controlled date and view, and defaults for both', async () => {
    const date = signal<`${number}-${number}-${number}`>('2026-11-24')
    const view = signal<SchedulerView>('week')
    @Component({
      imports: [Scheduler],
      template: `<div hamurSchedulerRoot [date]="date()" [view]="view()" today="2026-11-10">
          <h2 hamurSchedulerHeading data-testid="heading"></h2>
        </div>
        <div
          hamurSchedulerRoot
          defaultDate="2027-01-05"
          defaultView="month"
          today="2026-11-10"
          data-testid="month"
        >
          <h2 hamurSchedulerHeading data-testid="heading2"></h2>
        </div>`,
    })
    class Host {
      date = date
      view = view
    }
    await render(Host)
    expect(screen.getByTestId('heading').textContent).toBe('November 22 – 28, 2026')
    expect(screen.getByTestId('month')).toHaveAttribute('data-view', 'month')
    expect(screen.getByTestId('heading2').textContent).toBe('January 2027')
    view.set('day')
    await flush()
    expect(screen.getByTestId('heading').textContent).toBe('Tuesday, November 24, 2026')
  })

  it('disables the buttons with the Root and marks it', async () => {
    class Host extends Data {
      dates: unknown[] = []
    }
    Component({
      imports: [Scheduler],
      template: scheduler('[disabled]="true" (dateChange)="dates.push($event)"'),
    })(Host)
    const { user, component } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('grid')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('next')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(component.dates).toHaveLength(0)
  })

  it('marks a read-only Grid and keeps the events from moving', async () => {
    class Host extends Data {}
    Component({ imports: [Scheduler], template: scheduler('readOnly') })(Host)
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('data-read-only')
    expect(screen.getByTestId('grid')).toHaveAttribute('aria-readonly', 'true')
    expect(screen.getByTestId('move-design')).toHaveAttribute('aria-disabled', 'true')
  })

  it('writes the roving tab stop, moves it with the arrows and selects with Enter, reporting valueChange', async () => {
    class Host extends Data {
      values: any[] = []
      refuse = true
    }
    Component({
      imports: [Scheduler],
      template: scheduler(
        '(valueChange)="values.push([$event.value, $event.details.reason]); refuse && $event.details.cancel()"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    const slot = (start: string) => screen.getByTestId(`slot-${start}`)
    expect(slot('2026-11-10T09:00')).toHaveAttribute('tabindex', '0')
    expect(slot('2026-11-10T09:30')).toHaveAttribute('tabindex', '-1')
    expect(slot('2026-11-10T09:30')).toHaveAttribute('aria-label')
    slot('2026-11-10T09:00').focus()
    await user.keyboard('{ArrowDown}')
    await flush()
    expect(slot('2026-11-10T09:30')).toHaveFocus()
    expect(slot('2026-11-10T09:30')).toHaveAttribute('tabindex', '0')
    expect(slot('2026-11-10T09:00')).toHaveAttribute('tabindex', '-1')
    await user.keyboard('{Enter}')
    await flush()
    expect(component.values).toHaveLength(1)
    expect(component.values[0][0]).toMatchObject({ start: '2026-11-10T09:30' })
    expect(component.values[0][1]).toBe('keyboard')
    expect(slot('2026-11-10T09:30')).not.toHaveAttribute('aria-selected', 'true')
    component.refuse = false
    await user.keyboard('{Enter}')
    await flush()
    expect(component.values).toHaveLength(2)
    expect(slot('2026-11-10T09:30')).toHaveAttribute('aria-selected', 'true')
    expect(slot('2026-11-10T09:30')).toHaveAttribute('data-selected')
  })

  it('selects a slot with the pointer and takes a controlled value', async () => {
    const value = signal<{ start: string; end: string } | null>({
      start: '2026-11-10T09:00',
      end: '2026-11-10T09:30',
    })
    class Host extends Data {
      value = value
      values: any[] = []
    }
    Component({
      imports: [Scheduler],
      template: scheduler('[value]="value()" (valueChange)="values.push($event)"'),
    })(Host)
    const { user, component } = await render(Host)
    expect(screen.getByTestId('slot-2026-11-10T09:00')).toHaveAttribute('data-selected')
    await user.click(screen.getByTestId('slot-2026-11-10T10:00'))
    await flush()
    expect(component.values.at(-1).details.reason).toBe('pointer')
    expect(screen.getByTestId('slot-2026-11-10T10:00')).not.toHaveAttribute('data-selected')
    value.set({ start: '2026-11-10T11:00', end: '2026-11-10T11:30' })
    await flush()
    expect(screen.getByTestId('slot-2026-11-10T11:00')).toHaveAttribute('data-selected')
  })

  it('writes the Events and their handles, reports action and takes disabled', async () => {
    class Host extends Data {}
    Component({ imports: [Scheduler], template: scheduler() })(Host)
    const { user, component } = await render(Host)
    const event = screen.getByTestId('event-design')
    expect(event).toHaveAttribute('role', 'button')
    expect(event.id).toMatch(/design/)
    expect(event).toHaveAttribute('aria-label', expect.stringContaining('Design review'))
    expect(event.style.getPropertyValue('--scheduler-event-span')).not.toBe('')
    const move = screen.getByTestId('move-design')
    expect(move).toHaveAttribute('aria-pressed', 'false')
    expect(move).toHaveAttribute('aria-labelledby', expect.stringContaining(event.id))
    expect(screen.getByTestId('resize-end-design')).toHaveAttribute('data-edge', 'end')
    event.focus()
    await user.keyboard('{Enter}')
    await flush()
    expect((component.actions.at(-1) as any).reason).toBe('keyboard')
  })

  it('moves an Event with a handle and reports eventChange, or with actionsRef', async () => {
    class Host extends Data {
      ref = { current: null as any }
      changes: any[] = []
    }
    Component({
      imports: [Scheduler],
      template: scheduler(
        '[actionsRef]="ref" (eventChange)="changes.push([$event.value.id, $event.value.kind, $event.details.reason])"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    component.ref.current.moveEvent('lunch', '2026-11-10T11:00', '2026-11-10T11:30')
    await flush()
    expect(component.changes.at(-1)).toEqual(['lunch', 'move', 'imperative-action'])
    const move = screen.getByTestId('move-design')
    move.focus()
    await user.keyboard('{Enter}')
    await flush()
    expect(move).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{ArrowDown}{Enter}')
    await flush()
    expect(component.changes.at(-1)[0]).toBe('design')
    expect(component.changes.at(-1)[2]).toBe('keyboard')
  })

  it('changes the view with actionsRef and reports viewChange', async () => {
    class Host extends Data {
      ref = { current: null as any }
      views: any[] = []
    }
    Component({
      imports: [Scheduler],
      template: scheduler(
        '[actionsRef]="ref" (viewChange)="views.push([$event.value, $event.details.reason])"',
      ),
    })(Host)
    const { component } = await render(Host)
    component.ref.current.setView('day')
    await flush()
    expect(component.views).toEqual([['day', 'imperative-action']])
    expect(screen.getByTestId('root')).toHaveAttribute('data-view', 'day')
  })

  it('renders the Agenda with its days, headings and Empty, from a template or a children function', async () => {
    @Component({
      imports: [Scheduler],
      template: `<div
          hamurSchedulerRoot
          today="2026-11-10"
          view="agenda"
          [events]="events"
          data-testid="root"
        >
          <div hamurSchedulerAgenda aria-label="Agenda" data-testid="agenda">
            <ng-template hamurSchedulerAgendaContent let-agenda>
              @for (day of agenda.days; track day.date) {
                <div
                  hamurSchedulerAgendaDay
                  [date]="day.date"
                  [attr.data-testid]="'day-' + day.date"
                >
                  <h3 hamurSchedulerAgendaHeading [attr.data-testid]="'heading-' + day.date"></h3>
                  @for (segment of day.events; track segment.id) {
                    <div
                      hamurSchedulerEvent
                      [event]="eventOf(segment.id)"
                      [segment]="segment"
                      [attr.data-testid]="'event-' + segment.id"
                    >
                      {{ eventOf(segment.id).title }}
                    </div>
                  }
                </div>
              }
            </ng-template>
          </div>
          <div hamurSchedulerEmpty data-testid="empty">Nothing</div>
        </div>
        <div hamurSchedulerRoot today="2026-11-10" view="agenda" data-testid="root2">
          <div hamurSchedulerAgenda aria-label="Agenda" [children]="fn" data-testid="fn"></div>
          <div hamurSchedulerEmpty data-testid="empty2" data-extra="e">Nothing</div>
        </div>`,
    })
    class Host extends Data {
      fn = (agenda: { days: unknown[] }) => `days:${agenda.days.length}`
    }
    await render(Host)
    const day = screen.getByTestId('day-2026-11-10')
    expect(day).toHaveAttribute('role', 'group')
    expect(day).toHaveAttribute('data-today')
    expect(day).toHaveAttribute('aria-labelledby', screen.getByTestId('heading-2026-11-10').id)
    expect(screen.getByTestId('day-2026-11-11')).toHaveAttribute('data-empty')
    expect(screen.getByTestId('event-design')).toHaveAttribute('tabindex', '0')
    expect(screen.queryByTestId('empty')).toBe(null)
    expect(screen.getByTestId('fn').textContent).toBe('days:7')
    expect(screen.getByTestId('empty2')).toHaveAttribute('data-view', 'agenda')
  })

  it('takes labels, a locale and the grid’s children function', async () => {
    @Component({
      imports: [Scheduler],
      template: `<div
        hamurSchedulerRoot
        today="2026-11-10"
        locale="de"
        [labels]="{ today: 'Heute' }"
        [events]="[]"
      >
        <button hamurSchedulerTodayButton data-testid="today"></button>
        <h2 hamurSchedulerHeading data-testid="heading"></h2>
        <div hamurSchedulerGrid aria-label="G" [children]="fn" data-testid="fn"></div>
      </div>`,
    })
    class Host {
      fn = (grid: { days: unknown[]; view: string }) => `${grid.view}:${grid.days.length}`
    }
    await render(Host)
    expect(screen.getByTestId('today')).toHaveAttribute('aria-label', 'Heute')
    expect(screen.getByTestId('heading').textContent).toMatch(/Nov/)
    expect(screen.getByTestId('fn').textContent).toBe('week:7')
  })

  it('throws for a part outside its Root and warns', async () => {
    @Component({ imports: [Scheduler], template: `<h2 hamurSchedulerHeading></h2>` })
    class Outside {}
    await expect(render(Outside)).rejects.toThrow(
      /Scheduler\.Heading is rendered outside Scheduler\.Root/,
    )
    expect(warn.mock.calls.flat().join('\n')).toMatch(/Scheduler/)
  })

  it('waits for the Grid content after the Root binds its inputs', async () => {
    class Host extends Data {}
    Component({ imports: [Scheduler], template: scheduler() })(Host)
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('event-design')).toBeInTheDocument())
    expect(screen.getByTestId('event-offsite')).toBeInTheDocument()
  })
})
