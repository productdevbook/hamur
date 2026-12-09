import { expect, vi } from 'vitest'

/** A Tuesday; the Day view shows 09:00 to 10:00, two 30-minute rows, with now at 09:10. */
export const day = {
  today: '2026-11-10' as const,
  now: '2026-11-10T09:10' as const,
  minTime: '09:00' as const,
  maxTime: '10:00' as const,
  locale: 'en-US',
}

export const events = [
  {
    id: 'standup',
    title: 'Standup',
    start: '2026-11-10T09:30' as const,
    end: '2026-11-10T10:00' as const,
  },
]

export const navigation = { variant: 'outline', size: 'icon-sm' } as const

export const today = { variant: 'outline', size: 'sm' } as const

export const icons = {
  prev: ['m15 18-6-6 6-6'],
  next: ['m9 18 6-6-6-6'],
  grip: ['9 12', '9 5', '9 19', '15 12', '15 5', '15 19'],
}

export type SchedulerClassNames = Record<
  | 'root'
  | 'heading'
  | 'prev'
  | 'next'
  | 'today'
  | 'grid'
  | 'header'
  | 'body'
  | 'row'
  | 'headerCell'
  | 'rowHeader'
  | 'slot'
  | 'event'
  | 'move'
  | 'resize'
  | 'now'
  | 'more',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

function shapes(svg: Element) {
  return [...svg.children].map(
    (c) => c.getAttribute('d') ?? `${c.getAttribute('cx')} ${c.getAttribute('cy')}`,
  )
}

/**
 * The composed Day view: each part's classes (as sets, since Angular writes them one by one; the
 * first row, header cell, row header and slot), the Root a `group` named by the Heading, the
 * outline icon-sm PrevButton and NextButton named by `labels` with lucide's chevrons, the TodayButton
 * named by its text, the `grid` with an all-day cell and two timed slots, the Standup Event with its
 * MoveHandle (lucide's GripVertical) and end ResizeHandle after it, the NowIndicator and the
 * MoreButton.
 */
export function expectScheduler(
  classNames: SchedulerClassNames,
  iconClassNames: Record<'navigation' | 'grip', string>,
) {
  const elements = {
    root: slot('scheduler'),
    heading: slot('scheduler-heading'),
    prev: slot('scheduler-prev-button'),
    next: slot('scheduler-next-button'),
    today: slot('scheduler-today-button'),
    grid: slot('scheduler-grid'),
    header: slot('scheduler-grid-header'),
    body: slot('scheduler-grid-body'),
    row: slot('scheduler-grid-row'),
    headerCell: slot('scheduler-header-cell'),
    rowHeader: slot('scheduler-row-header'),
    slot: slot('scheduler-slot'),
    event: slot('scheduler-event'),
    move: slot('scheduler-move-handle'),
    resize: slot('scheduler-resize-handle'),
    now: slot('scheduler-now-indicator'),
    more: slot('scheduler-more-button'),
  }
  for (const [part, element] of Object.entries(elements)) {
    expect([part, sorted(element.getAttribute('class') ?? '')]).toEqual([
      part,
      sorted(classNames[part as keyof typeof elements]),
    ])
  }
  const { root, heading, prev, next, grid, event, move, resize, now, more } = elements
  expect(root.getAttribute('role')).toBe('group')
  expect(root.getAttribute('data-view')).toBe('day')
  expect(root.getAttribute('aria-labelledby')).toBe(heading.id)
  expect(heading.tagName).toBe('H2')
  expect(heading.textContent).toBe('Tuesday, November 10, 2026')
  expect(prev.tagName).toBe('BUTTON')
  expect(prev.getAttribute('aria-label')).toBe('Previous day')
  expect(next.getAttribute('aria-label')).toBe('Next day')
  expect(elements.today.textContent).toBe('Today')
  for (const [button, shape] of [
    [prev, icons.prev],
    [next, icons.next],
  ] as const) {
    const svg = button.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(shapes(svg)).toEqual(shape)
    expect(sorted(svg.getAttribute('class') ?? '')).toEqual(sorted(iconClassNames.navigation))
  }
  expect(grid.getAttribute('role')).toBe('grid')
  expect(grid.getAttribute('aria-labelledby')).toBe(heading.id)
  expect(grid.querySelectorAll('[role="gridcell"]')).toHaveLength(3)
  expect(elements.headerCell.getAttribute('role')).toBe('columnheader')
  expect(elements.headerCell.hasAttribute('abbr')).toBe(false)
  expect(event.getAttribute('role')).toBe('button')
  expect(event.getAttribute('aria-label')).toBe(
    'Standup, 9:30 AM to 10:00 AM, Tuesday, November 10, 2026',
  )
  expect(event.style.getPropertyValue('--scheduler-event-span')).toBe('1')
  expect(move.tagName).toBe('BUTTON')
  expect(move.previousElementSibling).toBe(event)
  expect(move.getAttribute('aria-pressed')).toBe('false')
  const grip = move.querySelector('svg')!
  expect(grip.getAttribute('aria-hidden')).toBe('true')
  expect(shapes(grip)).toEqual(icons.grip)
  expect(sorted(grip.getAttribute('class') ?? '')).toEqual(sorted(iconClassNames.grip))
  expect(resize.previousElementSibling).toBe(move)
  expect(resize.getAttribute('data-edge')).toBe('end')
  expect(now.getAttribute('aria-hidden')).toBe('true')
  expect(more.tagName).toBe('BUTTON')
  expect(more.getAttribute('aria-label')).toBe('2 more events on Tuesday, November 10')
  expect(document.querySelector('[data-slot="scheduler-placeholder"]')).toBe(null)
}

/** A press on the NextButton shows the next day. */
export async function expectNextShowsTomorrow(press: (action: () => void) => unknown = (a) => a()) {
  const heading = slot('scheduler-heading')
  await press(() => slot('scheduler-next-button').click())
  await vi.waitFor(() => expect(heading.textContent).toBe('Wednesday, November 11, 2026'))
}

/** Enter on the MoveHandle picks the Event up: `aria-pressed`, and the move Placeholder. */
export async function expectGrabShowsPlaceholder(
  placeholderClassName: string,
  press: (action: () => void) => unknown = (a) => a(),
) {
  const move = slot('scheduler-move-handle')
  await press(() => move.focus())
  expect(document.activeElement).toBe(move)
  await press(() =>
    move.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    ),
  )
  await vi.waitFor(() => expect(move.getAttribute('aria-pressed')).toBe('true'))
  const placeholder = slot('scheduler-placeholder')
  expect(placeholder.getAttribute('aria-hidden')).toBe('true')
  expect(placeholder.getAttribute('data-kind')).toBe('move')
  expect(sorted(placeholder.getAttribute('class') ?? '')).toEqual(sorted(placeholderClassName))
}

export type AgendaClassNames = Record<'agenda' | 'day' | 'heading' | 'empty', string>

/** The agenda of a range with no events: empty day groups and the Empty. */
export function expectAgenda(classNames: AgendaClassNames) {
  const elements = {
    agenda: slot('scheduler-agenda'),
    day: slot('scheduler-agenda-day'),
    heading: slot('scheduler-agenda-heading'),
    empty: slot('scheduler-empty'),
  }
  for (const [part, element] of Object.entries(elements)) {
    expect([part, sorted(element.getAttribute('class') ?? '')]).toEqual([
      part,
      sorted(classNames[part as keyof typeof elements]),
    ])
  }
  expect(elements.day.getAttribute('role')).toBe('group')
  expect(elements.day.hasAttribute('data-empty')).toBe(true)
  expect(elements.day.getAttribute('aria-labelledby')).toBe(elements.heading.id)
  expect(elements.heading.tagName).toBe('H3')
  expect(elements.heading.textContent).toBe('Tuesday, November 10, 2026')
  expect(elements.empty.textContent).toBe('No events')
}
