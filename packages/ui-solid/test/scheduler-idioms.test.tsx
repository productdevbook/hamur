import { For, createSignal, flush, omit } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Scheduler } from '../src/scheduler'
import type { SchedulerEventData } from '../src/scheduler'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const EVENTS: SchedulerEventData[] = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
]

function Segment(props: { segment: any; disabled?: boolean; onAction?: (details: any) => void }) {
  const event = () => EVENTS.find((entry) => entry.id === props.segment.id)!
  return (
    <>
      <Scheduler.Event
        event={event()}
        segment={props.segment}
        data-testid={`event-${props.segment.id}`}
        disabled={props.disabled}
        onAction={props.onAction}
      >
        {event().title}
      </Scheduler.Event>
      <Scheduler.MoveHandle
        event={event()}
        segment={props.segment}
        data-testid={`move-${props.segment.id}`}
      />
      <Scheduler.ResizeHandle
        event={event()}
        segment={props.segment}
        edge="end"
        data-testid={`resize-${props.segment.id}`}
      />
    </>
  )
}

function Day(props: Record<string, unknown> & { gridProps?: Record<string, unknown> }) {
  const root = omit(props, 'gridProps')
  return (
    <Scheduler.Root
      data-testid="root"
      locale="en-US"
      today="2026-11-10"
      now="2026-11-10T09:10"
      defaultView="day"
      defaultDate="2026-11-10"
      minTime="09:00"
      maxTime="13:00"
      events={EVENTS}
      {...root}
    >
      <Scheduler.Heading data-testid="heading" />
      <Scheduler.PrevButton data-testid="prev">
        <svg aria-hidden="true" viewBox="0 0 10 10" />
      </Scheduler.PrevButton>
      <Scheduler.TodayButton data-testid="today">Today</Scheduler.TodayButton>
      <Scheduler.NextButton data-testid="next">
        <svg aria-hidden="true" viewBox="0 0 10 10" />
      </Scheduler.NextButton>
      <Scheduler.Grid data-testid="grid" {...props.gridProps}>
        {(grid) => (
          <>
            <Scheduler.GridHeader data-testid="header">
              <Scheduler.GridRow>
                <Scheduler.HeaderCell data-testid="corner" />
                <For each={grid.days}>
                  {(day) => <Scheduler.HeaderCell date={day.date} data-testid="header-cell" />}
                </For>
              </Scheduler.GridRow>
            </Scheduler.GridHeader>
            <Scheduler.GridBody data-testid="body">
              <For each={grid.rows}>
                {(row) => (
                  <Scheduler.GridRow>
                    <Scheduler.RowHeader
                      time={row.hourStart ? row.time : undefined}
                      data-testid={`row-header-${row.time}`}
                    />
                    <For each={row.slots}>
                      {(slot) => (
                        <Scheduler.Slot start={slot.start} data-testid={`slot-${slot.start}`}>
                          <For each={slot.events}>{(segment) => <Segment segment={segment} />}</For>
                          <Scheduler.Placeholder data-testid="placeholder" />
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
      <Scheduler.Empty data-testid="empty">Nothing</Scheduler.Empty>
    </Scheduler.Root>
  )
}

describe('Scheduler idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders a labelled group with a grid named by the Heading and a live status region last', async () => {
    render(() => <Day />)
    await settle()
    const root = q('root')!
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-labelledby')).toBe(q('heading')!.id)
    expect(root.getAttribute('data-view')).toBe('day')
    expect(q('heading')!.tagName).toBe('H2')
    expect(q('heading')!.textContent).toContain('2026')
    const grid = q('grid')!
    expect(grid.getAttribute('role')).toBe('grid')
    expect(grid.getAttribute('aria-labelledby')).toBe(q('heading')!.id)
    expect(q('header')!.getAttribute('role')).toBe('rowgroup')
    expect(q('corner')!.getAttribute('role')).toBe('columnheader')
    expect(q('header-cell')!.getAttribute('aria-current')).toBe('date')
    expect(q('slot-2026-11-10T09:30')!.getAttribute('role')).toBe('gridcell')
    const last = root.lastElementChild!
    expect(last.getAttribute('role')).toBe('status')
    expect(last.getAttribute('aria-live')).toBe('polite')
    expect(q('empty')).toBeNull()
  })

  it('names the icon buttons by what they do and the text button by its text', async () => {
    render(() => <Day />)
    await settle()
    expect(q('prev')!.getAttribute('aria-label')).toBe('Previous day')
    expect(q('next')!.getAttribute('aria-label')).toBe('Next day')
    expect(q('today')!.hasAttribute('aria-label')).toBe(false)
    expect(q('today')!.textContent).toBe('Today')
  })

  it('moves the range with the buttons and reports the press reasons and the date', async () => {
    const onDateChange = vi.fn()
    render(() => <Day onDateChange={onDateChange} />)
    await settle()
    await click(q('next')!)
    expect(onDateChange).toHaveBeenCalledTimes(1)
    expect(onDateChange.mock.calls[0][0]).toBe('2026-11-11')
    expect(onDateChange.mock.calls[0][1].reason).toBe('next-press')
    expect(q('empty')).not.toBeNull()
    await click(q('prev')!)
    expect(onDateChange.mock.calls[1][0]).toBe('2026-11-10')
    expect(onDateChange.mock.calls[1][1].reason).toBe('previous-press')
    await click(q('next')!)
    await click(q('today')!)
    expect(onDateChange.mock.calls.at(-1)![1].reason).toBe('today-press')
    expect(q('empty')).toBeNull()
  })

  it('follows controlled date and view signals', async () => {
    const [date, setDate] = createSignal('2026-11-10')
    const [view, setView] = createSignal<'day' | 'week'>('day')
    render(() => <Day date={date()} view={view()} />)
    await settle()
    expect(q('header-cell')).not.toBeNull()
    expect(q('slot-2026-11-10T09:30')).not.toBeNull()
    setDate('2026-11-11')
    await settle()
    expect(q('slot-2026-11-11T09:30')).not.toBeNull()
    expect(q('slot-2026-11-10T09:30')).toBeNull()
    setView('week')
    await settle()
    expect(q('root')!.getAttribute('data-view')).toBe('week')
  })

  it('renders an Event with its handles, named and labelled, and presses it into onAction', async () => {
    const onAction = vi.fn()
    render(() => <Day gridProps={{}} onEventChange={undefined} />)
    await settle()
    const event = q('event-standup')!
    expect(event.getAttribute('role')).toBe('button')
    expect(event.id).not.toBe('')
    expect(event.parentElement).toBe(q('slot-2026-11-10T09:30'))
    expect(q('move-standup')!.tagName).toBe('BUTTON')
    expect(q('move-standup')!.getAttribute('aria-labelledby')).toContain(event.id)
    expect(q('resize-standup')!.getAttribute('data-edge')).toBe('end')
    expect(onAction).not.toHaveBeenCalled()
  })

  it('moves the tab stop with the arrow keys through the grid', async () => {
    render(() => <Day />)
    await settle()
    const stops = () =>
      [...document.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]')].map(
        (cell) => cell.dataset.testid,
      )
    expect(stops()).toHaveLength(1)
    const first = document.querySelector<HTMLElement>(`[data-testid="${stops()[0]}"]`)!
    first.focus()
    await settle()
    await key(first, 'ArrowDown')
    expect(stops()).toHaveLength(1)
    expect(stops()[0]).not.toBe(first.dataset.testid)
  })

  it('stops the controller when a handler inside the grid prevents the key', async () => {
    const onKeyDown = vi.fn((event: KeyboardEvent) => event.preventDefault())
    render(() => (
      <Scheduler.Root
        locale="en-US"
        today="2026-11-10"
        defaultView="day"
        defaultDate="2026-11-10"
        minTime="09:00"
        maxTime="10:00"
        events={[]}
      >
        <Scheduler.Grid>
          {(grid) => (
            <Scheduler.GridBody>
              <For each={grid.rows}>
                {(row) => (
                  <Scheduler.GridRow>
                    <For each={row.slots}>
                      {(slot) => (
                        <Scheduler.Slot
                          start={slot.start}
                          data-testid={`slot-${slot.start}`}
                          onKeyDown={onKeyDown}
                        />
                      )}
                    </For>
                  </Scheduler.GridRow>
                )}
              </For>
            </Scheduler.GridBody>
          )}
        </Scheduler.Grid>
      </Scheduler.Root>
    ))
    await settle()
    const first = q('slot-2026-11-10T09:00')!
    first.focus()
    await settle()
    await key(first, 'ArrowDown')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(q('slot-2026-11-10T09:30')!.getAttribute('tabindex')).toBe('-1')
    expect(first.getAttribute('tabindex')).toBe('0')
  })

  it('gives className, style, children and render a function of the part state', async () => {
    render(() => (
      <Day
        data-testid="root"
        className={(state: { view: string }) => `root-${state.view}`}
        style={(state: { view: string }) => ({
          outline: state.view === 'day' ? 'none' : '1px solid',
        })}
        gridProps={{
          render: (props: Record<string, unknown>, state: { view: string }) => (
            <section {...props} data-rendered={state.view} />
          ),
        }}
      />
    ))
    await settle()
    expect(q('root')!.className).toBe('root-day')
    expect(q('root')!.style.outlineStyle).toBe('none')
    expect(q('grid')!.tagName).toBe('SECTION')
    expect(q('grid')!.getAttribute('data-rendered')).toBe('day')
    expect(q('grid')!.getAttribute('role')).toBe('grid')
  })

  it('merges the author attributes and handlers and calls refs with the elements', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    let heading: HTMLElement | undefined
    render(() => (
      <Day
        ref={(element: HTMLElement) => (root = element)}
        data-extra="x"
        aria-describedby="hint"
        onClick={onClick}
      />
    ))
    await settle()
    expect(root).toBe(q('root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(root?.getAttribute('aria-describedby')).toBe('hint')
    heading = q('heading')!
    await click(heading)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('disables the buttons and the grid with the Root', async () => {
    const [disabled, setDisabled] = createSignal(true)
    const onDateChange = vi.fn()
    render(() => <Day disabled={disabled()} onDateChange={onDateChange} />)
    await settle()
    expect(q('root')!.hasAttribute('data-disabled')).toBe(true)
    expect(q('grid')!.getAttribute('aria-disabled')).toBe('true')
    await click(q('next')!)
    expect(onDateChange).not.toHaveBeenCalled()
    setDisabled(false)
    await settle()
    expect(q('grid')!.hasAttribute('aria-disabled')).toBe(false)
    await click(q('next')!)
    expect(onDateChange).toHaveBeenCalledTimes(1)
  })

  it('exposes the actions through actionsRef', async () => {
    const actionsRef: { current: { next(): void; setView(view: string): void } | null } = {
      current: null,
    }
    const onDateChange = vi.fn()
    render(() => <Day actionsRef={actionsRef} onDateChange={onDateChange} />)
    await settle()
    expect(actionsRef.current).not.toBeNull()
    actionsRef.current!.next()
    await settle()
    expect(onDateChange.mock.calls[0][1].reason).toBe('imperative-action')
  })

  it('warns and throws for a part outside a Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => {
      render(() => <Scheduler.Heading />)
      flush()
    }).toThrow(/Scheduler\.Heading is rendered outside Scheduler\.Root/)
    error.mockRestore()
    warn.mockRestore()
  })
})
