import { composingKey } from '../neutral/composingKey'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM, resetBrowserPointer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  useFixtureStyles,
  AGENDA_EVENTS,
  Agenda,
  Big,
  Controlled,
  Day,
  Disabled,
  InDialog,
  MONTH_EVENTS,
  MOUSE,
  Month,
  NoHeading,
  OVERNIGHT_EVENT,
  Overnight,
  ReadOnly,
  Rtl,
  SECOND,
  SchedulerFixture,
  Server,
  TODAY,
  TOUCH,
  Unavailable,
  WEEK_DAYS,
  WEEK_EVENTS,
  WEEK_LAYOUT,
  Week,
  Window,
  WorkWeek,
  after,
  allDay,
  before,
  cell,
  centreOf,
  cssNumber,
  dayText,
  dragBy,
  event,
  eventName,
  focus,
  fullDateText,
  grid,
  gridcells,
  header,
  headerDays,
  heading,
  keyDown,
  layoutOf,
  monthText,
  moveHandle,
  nextButton,
  nowIndicator,
  pickUp,
  placeholder,
  placeholderSlot,
  ported,
  press,
  pressKey,
  prevButton,
  previewSlots,
  queryEvent,
  rangeText,
  realWait,
  reasons,
  resizeEnd,
  resizeStart,
  root,
  rowHeader,
  segments,
  selectedSlots,
  setPageHidden,
  settle,
  slot,
  slotName,
  status,
  statusRegion,
  stubPointerCapture,
  tabStops,
  tick,
  timeText,
  todayButton,
  touchMove,
  values,
} from './fixtures'
import type { ActionsRef, SchedulerEvent } from './fixtures'

/**
 * The behaviour tests of Scheduler. Upstream has no scheduler, so this file is the spec
 * (`docs/design/log/scheduler.md`, decision 63: the rows, the API and the neutral suite plan). It
 * is written once in the neutral form and runs on every adapter and on the React mirror. Every
 * fixture pins `locale`, `today` and `now` unless a test is about them, so nothing depends on the
 * clock or the machine's locale; names are formatted with `Intl` as the component formats them.
 *
 * Chromium only (`it.skipIf(isJSDOM)`): layout, pointer gestures, touch and scrolling.
 */

const [, , STANDUP, SYNC, LUNCH, OFFSITE] = WEEK_EVENTS
const TUE = (time: string) => `${TODAY}T${time}`
const WED = (time: string) => `2026-11-11T${time}`

/** A week later: the app's own move of an event out of the view. */
const nextWeek = (value: string) => value.replace('2026-11-11', '2026-11-18')

/** A `selectstart` on Lunch; `true` when nothing prevented it. */
const selectStart = () =>
  event('lunch').dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))

async function until(condition: () => boolean, frames = 60) {
  for (let frame = 0; frame < frames && !condition(); frame += 1) {
    await realWait(16)
  }
}

describe.skipIf(!ported)('<Scheduler />', () => {
  const { render, renderToString } = createRenderer()
  useFixtureStyles()

  beforeEach(async () => {
    await resetBrowserPointer()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('semantics', () => {
    it('renders the Root as a div with role="group" named by the Heading, an h2 with aria-live="polite" and aria-atomic="true"', async () => {
      await render(<Week />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'group')
      expect(heading().tagName).toBe('H2')
      expect(heading().id).not.toBe('')
      expect(root()).toHaveAttribute('aria-labelledby', heading().id)
      expect(heading()).toHaveAttribute('aria-live', 'polite')
      expect(heading()).toHaveAttribute('aria-atomic', 'true')
      expect(root()).toHaveAccessibleName(rangeText('2026-11-08', '2026-11-14'))
    })

    it('sets data-view and the slot count, day count and slot duration variables on the Root', async () => {
      await render(<Week />)

      expect(root()).toHaveAttribute('data-view', 'week')
      expect(cssNumber(root(), '--scheduler-slot-count')).toBe(12)
      expect(cssNumber(root(), '--scheduler-day-count')).toBe(7)
      expect(cssNumber(root(), '--scheduler-slot-duration')).toBe(30)
    })

    it('renders an empty polite, atomic status region as the Root’s last child', async () => {
      await render(<Week />)

      expect(statusRegion()).toHaveAttribute('role', 'status')
      expect(statusRegion()).toHaveAttribute('aria-live', 'polite')
      expect(statusRegion()).toHaveAttribute('aria-atomic', 'true')
      expect(status()).toBe('')
    })

    it('renders the Grid as role="grid" named by the Heading, with no aria-multiselectable, aria-rowcount or aria-colcount', async () => {
      await render(<Week />)

      expect(grid().tagName).toBe('DIV')
      expect(grid()).toHaveAttribute('role', 'grid')
      expect(grid()).toHaveAttribute('aria-labelledby', heading().id)
      expect(grid()).toHaveAttribute('data-view', 'week')
      for (const name of [
        'aria-multiselectable',
        'aria-rowcount',
        'aria-colcount',
        'aria-readonly',
      ]) {
        expect(grid()).not.toHaveAttribute(name)
      }
    })

    it('renders the GridHeader and GridBody as rowgroups and every GridRow as a row without aria-selected or aria-rowindex', async () => {
      await render(<Week />)

      expect(screen.getByTestId('header')).toHaveAttribute('role', 'rowgroup')
      expect(screen.getByTestId('body')).toHaveAttribute('role', 'rowgroup')
      const rows = Array.from(grid().querySelectorAll('[role="row"]'))
      // The day headers, the all-day row and twelve slot rows.
      expect(rows).toHaveLength(14)
      for (const row of rows) {
        expect(row).not.toHaveAttribute('aria-selected')
        expect(row).not.toHaveAttribute('aria-rowindex')
      }
    })

    it('renders each day’s HeaderCell as a columnheader with scope, abbr and aria-label the full weekday and date, and a <time datetime>', async () => {
      await render(<Week />)

      for (const date of WEEK_DAYS) {
        expect(header(date)).toHaveAttribute('role', 'columnheader')
        expect(header(date)).toHaveAttribute('scope', 'col')
        expect(header(date)).toHaveAttribute('abbr', dayText(date))
        expect(header(date)).toHaveAttribute('aria-label', dayText(date))
        expect(header(date).querySelector('time')).toHaveAttribute('datetime', date)
      }
      expect(header(TODAY).textContent).toContain('Tue')
      expect(header(TODAY).textContent).toContain('10')
    })

    it('marks today’s HeaderCell with aria-current="date" and data-today, and the weekend’s with data-weekend', async () => {
      await render(<Week />)

      expect(header(TODAY)).toHaveAttribute('aria-current', 'date')
      expect(header(TODAY)).toHaveAttribute('data-today')
      expect(header('2026-11-11')).not.toHaveAttribute('aria-current')
      expect(header('2026-11-11')).not.toHaveAttribute('data-today')
      expect(header('2026-11-08')).toHaveAttribute('data-weekend')
      expect(header('2026-11-14')).toHaveAttribute('data-weekend')
      expect(header('2026-11-11')).not.toHaveAttribute('data-weekend')
    })

    it('renders the HeaderCell without date or weekday as the empty corner', async () => {
      await render(<Week />)
      const corner = screen.getByTestId('corner')

      expect(corner).toHaveAttribute('role', 'columnheader')
      expect(corner.textContent).toBe('')
      expect(corner).not.toHaveAttribute('aria-label')
      expect(corner).not.toHaveAttribute('abbr')
    })

    it('renders a RowHeader with the hour’s time and data-hour, the other rows of the hour empty and aria-hidden', async () => {
      await render(<Week />)

      expect(rowHeader('09:00')).toHaveAttribute('role', 'rowheader')
      expect(rowHeader('09:00').textContent).toBe(timeText('09:00'))
      expect(rowHeader('09:00')).toHaveAttribute('data-hour')
      expect(rowHeader('09:00')).not.toHaveAttribute('aria-hidden')
      expect(rowHeader('09:30')).toHaveAttribute('role', 'rowheader')
      expect(rowHeader('09:30').textContent).toBe('')
      expect(rowHeader('09:30')).toHaveAttribute('aria-hidden', 'true')
      expect(rowHeader('09:30')).not.toHaveAttribute('data-hour')
    })

    it('renders the all-day row’s RowHeader with the “All day” text', async () => {
      await render(<Week />)
      const allDayHeader = screen.getByTestId('all-day-header')

      expect(allDayHeader).toHaveAttribute('role', 'rowheader')
      expect(allDayHeader.textContent).toBe('All day')
      expect(allDayHeader).not.toHaveAttribute('aria-hidden')
    })

    it('renders every Slot as a gridcell named by weekday, date and time, and the event count of the events starting in it', async () => {
      await render(<Week />)

      // Seven all-day cells and 7 × 12 slots.
      expect(gridcells()).toHaveLength(91)
      expect(slot('2026-11-08T08:00')).toHaveAttribute('role', 'gridcell')
      expect(slot('2026-11-08T08:00')).toHaveAttribute('aria-label', slotName('2026-11-08T08:00'))
      expect(slot(TUE('09:30'))).toHaveAttribute('aria-label', `${slotName(TUE('09:30'))}, 1 event`)
      // Design review starts in it; Standup and Sync start later and add nothing.
      expect(slot(TUE('09:00'))).toHaveAttribute('aria-label', `${slotName(TUE('09:00'))}, 1 event`)
      expect(slot(TUE('11:00'))).toHaveAttribute('aria-label', slotName(TUE('11:00')))
    })

    it('names an all-day Slot “<weekday>, <date>, all day” with its event count', async () => {
      await render(<Week />)

      expect(allDay('2026-11-12')).toHaveAttribute('role', 'gridcell')
      expect(allDay('2026-11-12')).toHaveAttribute(
        'aria-label',
        `${dayText('2026-11-12')}, all day, 1 event`,
      )
      expect(allDay('2026-11-11')).toHaveAttribute(
        'aria-label',
        `${dayText('2026-11-11')}, all day`,
      )
    })

    it('sets aria-selected="false" on every selectable Slot and aria-current="date" on today’s all-day cell only', async () => {
      await render(<Week />)

      for (const element of gridcells()) {
        expect(element).toHaveAttribute('aria-selected', 'false')
      }
      expect(allDay(TODAY)).toHaveAttribute('aria-current', 'date')
      expect(allDay('2026-11-11')).not.toHaveAttribute('aria-current')
      expect(slot(TUE('09:00'))).not.toHaveAttribute('aria-current')
    })

    it('sets data-today and data-weekend on the Slots of today and of the weekend', async () => {
      await render(<Week />)

      expect(slot(TUE('11:00'))).toHaveAttribute('data-today')
      expect(slot(WED('11:00'))).not.toHaveAttribute('data-today')
      expect(slot('2026-11-14T11:00')).toHaveAttribute('data-weekend')
      expect(slot(WED('11:00'))).not.toHaveAttribute('data-weekend')
    })

    it('renders an Event as a div with role="button" named title first: “Standup, 9:30 AM to 10:00 AM, Tuesday, November 10, 2026”', async () => {
      await render(<Week />)

      expect(event('standup').tagName).toBe('DIV')
      expect(event('standup')).toHaveAttribute('role', 'button')
      expect(event('standup')).toHaveAttribute('aria-label', eventName(STANDUP))
      expect(event('standup')).toHaveAccessibleName(eventName(STANDUP))
      expect(event('standup')).not.toHaveAttribute('aria-disabled')
      expect(event('standup').textContent).toBe('Standup')
    })

    it('names an all-day Event “<title>, all day, <full date>”', async () => {
      await render(<Week />)

      expect(event('offsite')).toHaveAttribute(
        'aria-label',
        `Team offsite, all day, ${fullDateText('2026-11-12')}`,
      )
    })

    it('names a multi-day Event with its start and end, each with its date', async () => {
      await render(<Overnight />)
      // The rows come in time order, so the second day's 00:00 segment comes first in the DOM.
      const [first, second] = segments('late').sort((a, b) =>
        a.dataset.date!.localeCompare(b.dataset.date!),
      )

      const name = first.getAttribute('aria-label')!
      expect(name.startsWith('Late shift, ')).toBe(true)
      expect(name).toContain(timeText('22:00'))
      expect(name).toContain(timeText('02:00'))
      expect(name).toContain(' to ')
      expect(name).toContain('November 10')
      expect(name).toContain('November 11')
      expect(second.getAttribute('aria-label')).toBe(name)
    })

    it('gives the Events of the active cell tabindex 0 and every other Event tabindex -1', async () => {
      await render(<Week />)

      expect(tabStops()).toEqual([`slot-${TUE('09:00')}`])
      expect(event('design')).toHaveAttribute('tabindex', '0')
      for (const id of ['gym', 'standup', 'sync', 'lunch', 'offsite']) {
        expect(event(id)).toHaveAttribute('tabindex', '-1')
      }
    })

    it('renders the handles as buttons of type button with aria-pressed="false", data-edge and touch-action none', async () => {
      await render(<Week />)

      for (const handle of [moveHandle('standup'), resizeStart('standup'), resizeEnd('standup')]) {
        expect(handle.tagName).toBe('BUTTON')
        expect(handle).toHaveAttribute('type', 'button')
        expect(handle).toHaveAttribute('aria-pressed', 'false')
        expect(handle).not.toHaveAttribute('data-grabbed')
        expect(handle.style.touchAction).toBe('none')
      }
      expect(resizeStart('standup')).toHaveAttribute('data-edge', 'start')
      expect(resizeEnd('standup')).toHaveAttribute('data-edge', 'end')
      expect(moveHandle('standup')).not.toHaveAttribute('data-edge')
    })

    it('names the handles “Move event”, “Resize start of event” and “Resize end of event” followed by the Event’s name', async () => {
      await render(<Week />)

      expect(moveHandle('standup')).toHaveAttribute('aria-label', 'Move event')
      expect(moveHandle('standup')).toHaveAttribute(
        'aria-labelledby',
        `${moveHandle('standup').id} ${event('standup').id}`,
      )
      expect(moveHandle('standup')).toHaveAccessibleName(`Move event ${eventName(STANDUP)}`)
      expect(resizeStart('standup')).toHaveAccessibleName(
        `Resize start of event ${eventName(STANDUP)}`,
      )
      expect(resizeEnd('standup')).toHaveAccessibleName(`Resize end of event ${eventName(STANDUP)}`)
    })

    it('renders the handles right after their Event in the same Slot, never inside it', async () => {
      await render(<Week />)

      expect(event('standup').querySelector('button, [role="button"]')).toBe(null)
      expect(event('standup').parentElement).toBe(slot(TUE('09:30')))
      expect(event('standup').nextElementSibling).toBe(moveHandle('standup'))
      expect(moveHandle('standup').nextElementSibling).toBe(resizeStart('standup'))
      expect(resizeStart('standup').nextElementSibling).toBe(resizeEnd('standup'))
    })

    it('takes the handles of the inactive cells out of the Tab order and keeps the active cell’s in it', async () => {
      await render(<Week />)

      expect(moveHandle('standup')).toHaveAttribute('tabindex', '-1')
      expect(resizeEnd('lunch')).toHaveAttribute('tabindex', '-1')
      expect(moveHandle('design')).not.toHaveAttribute('tabindex', '-1')
      expect(resizeEnd('design')).not.toHaveAttribute('tabindex', '-1')
    })

    it('renders the NowIndicator aria-hidden in today’s first visible slot', async () => {
      await render(<Week />)

      expect(screen.getAllByTestId('now')).toHaveLength(1)
      expect(nowIndicator()).toHaveAttribute('aria-hidden', 'true')
      expect(nowIndicator()!.parentElement).toBe(slot(TUE('08:00')))
    })

    it('renders the Placeholder aria-hidden with data-kind', async () => {
      await render(<Week />)
      expect(placeholder()).toBe(null)

      await pickUp(moveHandle('standup'))

      expect(placeholder()).toHaveAttribute('aria-hidden', 'true')
      expect(placeholder()).toHaveAttribute('data-kind', 'move')
    })

    it('renders the decisions’ markup for a one-hour day: tab stop, now offset, the Event’s variables and the slot name', async () => {
      await render(<Day />)

      expect(heading().textContent).toBe(fullDateText(TODAY))
      expect(prevButton()).toHaveAttribute('aria-label', 'Previous day')
      expect(nextButton()).toHaveAttribute('aria-label', 'Next day')
      expect(cssNumber(root(), '--scheduler-slot-count')).toBe(2)
      expect(cssNumber(root(), '--scheduler-day-count')).toBe(1)
      expect(tabStops()).toEqual([`slot-${TUE('09:00')}`])
      expect(slot(TUE('09:00'))).toHaveAttribute('data-highlighted')
      expect(slot(TUE('09:30'))).not.toHaveAttribute('data-highlighted')
      expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(10 / 60, 3)
      expect(layoutOf(event('standup'))).toEqual({ column: 0, columns: 1, offset: 0, span: 1 })
      expect(slot(TUE('09:30'))).toHaveAttribute('aria-label', `${slotName(TUE('09:30'))}, 1 event`)
      expect(moveHandle('standup')).toHaveAccessibleName(`Move event ${eventName(STANDUP)}`)
    })

    it('names the PrevButton and NextButton from the labels of the view when their content has no text, and leaves the TodayButton’s text', async () => {
      await render(<Week />)

      expect(prevButton().tagName).toBe('BUTTON')
      expect(prevButton()).toHaveAttribute('type', 'button')
      expect(prevButton()).toHaveAttribute('aria-label', 'Previous week')
      expect(nextButton()).toHaveAttribute('aria-label', 'Next week')
      expect(todayButton()).toHaveAttribute('type', 'button')
      expect(todayButton()).not.toHaveAttribute('aria-label')
      expect(todayButton()).toHaveAccessibleName('Today')
    })

    it.each([
      { view: 'day', previous: 'Previous day', next: 'Next day' },
      { view: 'workWeek', previous: 'Previous work week', next: 'Next work week' },
      { view: 'month', previous: 'Previous month', next: 'Next month' },
      { view: 'agenda', previous: 'Previous 7 days', next: 'Next 7 days' },
    ])('names the buttons “$previous” and “$next” in $view', async ({ view, previous, next }) => {
      await render(<SchedulerFixture rootProps={{ defaultView: view }} />)

      expect(prevButton()).toHaveAttribute('aria-label', previous)
      expect(nextButton()).toHaveAttribute('aria-label', next)
    })

    it('takes a label from labels, ignores an undefined entry and keeps the other defaults', async () => {
      await render(
        <Week
          rootProps={{ labels: { moveHandle: 'Drag', nextWeek: undefined, allDay: 'Whole day' } }}
        />,
      )

      expect(moveHandle('standup')).toHaveAccessibleName(`Drag ${eventName(STANDUP)}`)
      expect(nextButton()).toHaveAttribute('aria-label', 'Next week')
      expect(screen.getByTestId('all-day-header').textContent).toBe('Whole day')
      expect(allDay('2026-11-11')).toHaveAttribute(
        'aria-label',
        `${dayText('2026-11-11')}, all day`,
      )
    })

    it('picks eventCountOne or eventCount by the locale’s plural rules', async () => {
      await render(
        <Month
          rootProps={{ labels: { eventCountOne: '{count} item', eventCount: '{count} items' } }}
        />,
      )

      expect(cell(TODAY).getAttribute('aria-label')!.startsWith(dayText(TODAY))).toBe(true)
      expect(cell(TODAY).getAttribute('aria-label')!.endsWith(', 4 items')).toBe(true)
      expect(cell('2026-11-12').getAttribute('aria-label')!.endsWith(', 1 item')).toBe(true)
      expect(cell('2026-11-11').getAttribute('aria-label')).not.toContain('item')
    })

    it('renders the month grid’s HeaderCells by weekday: the short name, abbr the long one', async () => {
      await render(<Month />)

      expect(screen.getByTestId('weekday-0')).toHaveAttribute('role', 'columnheader')
      expect(screen.getByTestId('weekday-0').textContent).toBe('Sun')
      expect(screen.getByTestId('weekday-0')).toHaveAttribute('abbr', 'Sunday')
      expect(screen.getByTestId('weekday-2')).toHaveAttribute('abbr', 'Tuesday')
    })

    it('marks today’s month cell with aria-current="date" and the next month’s days with data-outside-month', async () => {
      await render(<Month />)

      expect(cell(TODAY)).toHaveAttribute('role', 'gridcell')
      expect(cell(TODAY)).toHaveAttribute('aria-current', 'date')
      expect(cell(TODAY)).toHaveAttribute('data-today')
      expect(cell('2026-11-11')).not.toHaveAttribute('aria-current')
      expect(cell('2026-12-01')).toHaveAttribute('data-outside-month')
      expect(cell('2026-11-30')).not.toHaveAttribute('data-outside-month')
    })

    it('renders the MoreButton as a button named “2 more events on Tuesday, November 10” with data-count', async () => {
      await render(<Month />)
      const more = screen.getByTestId(`more-${TODAY}`)

      expect(more.tagName).toBe('BUTTON')
      expect(more).toHaveAttribute('type', 'button')
      expect(more).toHaveAttribute('aria-label', `2 more events on ${dayText(TODAY)}`)
      expect(more).toHaveAttribute('data-count', '2')
    })

    it('does nothing itself when the MoreButton is pressed', async () => {
      const onDateChange = vi.fn()
      const onViewChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Month rootProps={{ onDateChange, onViewChange, onValueChange }} />,
      )

      await user.click(screen.getByTestId(`more-${TODAY}`))

      expect(onDateChange).not.toHaveBeenCalled()
      expect(onViewChange).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-view', 'month')
    })

    it('renders the Agenda without a role, each AgendaDay a group named by its h3 AgendaHeading', async () => {
      await render(<Agenda />)
      const agenda = screen.getByTestId('agenda')
      const day = screen.getByTestId(`agenda-day-${TODAY}`)
      const dayHeading = screen.getByTestId(`agenda-heading-${TODAY}`)

      expect(agenda).not.toHaveAttribute('role')
      expect(day).toHaveAttribute('role', 'group')
      expect(dayHeading.tagName).toBe('H3')
      expect(dayHeading.textContent).toBe(fullDateText(TODAY))
      expect(dayHeading.querySelector('time')).toHaveAttribute('datetime', TODAY)
      expect(day).toHaveAttribute('aria-labelledby', dayHeading.id)
      expect(day).toHaveAccessibleName(fullDateText(TODAY))
    })

    it('marks today’s AgendaDay with data-today and the days without events with data-empty', async () => {
      await render(<Agenda />)

      expect(screen.getByTestId(`agenda-day-${TODAY}`)).toHaveAttribute('data-today')
      expect(screen.getByTestId(`agenda-day-${TODAY}`)).not.toHaveAttribute('data-empty')
      expect(screen.getByTestId('agenda-day-2026-11-11')).toHaveAttribute('data-empty')
      expect(screen.getByTestId('agenda-day-2026-11-11')).not.toHaveAttribute('data-today')
    })

    it('renders the agenda’s Events as buttons in the Tab sequence', async () => {
      await render(<Agenda />)

      for (const entry of AGENDA_EVENTS) {
        expect(event(entry.id)).toHaveAttribute('role', 'button')
        expect(event(entry.id)).toHaveAttribute('tabindex', '0')
      }
    })

    it('renders Empty only while the range has no events, with data-view and no role', async () => {
      const { setProps } = await render(<Agenda />)
      expect(screen.queryByTestId('empty')).toBe(null)

      await setProps({ events: [] })

      const empty = screen.getByTestId('empty')
      expect(empty.textContent).toBe('No events')
      expect(empty).not.toHaveAttribute('role')
      expect(empty).not.toHaveAttribute('aria-live')
      expect(empty).toHaveAttribute('data-view', 'agenda')
    })

    it('names the Grid by its aria-label when there is no Heading', async () => {
      await render(<NoHeading gridProps={{ 'aria-label': 'Team calendar' }} />)

      expect(grid()).toHaveAccessibleName('Team calendar')
      expect(grid()).not.toHaveAttribute('aria-labelledby')
    })
  })

  describe('ranges', () => {
    it('shows the seven days from the locale’s first day: Sunday in en-US', async () => {
      await render(<Week />)

      expect(headerDays()).toEqual(WEEK_DAYS)
    })

    it('shows the week from Monday in en-GB', async () => {
      await render(<Week rootProps={{ locale: 'en-GB' }} />)

      expect(headerDays()).toEqual([
        '2026-11-09',
        '2026-11-10',
        '2026-11-11',
        '2026-11-12',
        '2026-11-13',
        '2026-11-14',
        '2026-11-15',
      ])
    })

    it('starts the week on firstDayOfWeek', async () => {
      await render(<Week rootProps={{ firstDayOfWeek: 3 }} />)

      expect(headerDays()[0]).toBe('2026-11-04')
      expect(headerDays()).toHaveLength(7)
    })

    it('shows one day in day', async () => {
      await render(<SchedulerFixture rootProps={{ defaultView: 'day' }} />)

      expect(headerDays()).toEqual([TODAY])
      expect(grid()).toHaveAttribute('data-view', 'day')
    })

    it('shows the week without the weekend in workWeek', async () => {
      await render(<WorkWeek />)

      expect(headerDays()).toEqual([
        '2026-11-09',
        '2026-11-10',
        '2026-11-11',
        '2026-11-12',
        '2026-11-13',
      ])
    })

    it('leaves out Friday and Saturday in workWeek for ar-SA', async () => {
      await render(<WorkWeek rootProps={{ locale: 'ar-SA' }} />)

      expect(headerDays()).toEqual([
        '2026-11-08',
        '2026-11-09',
        '2026-11-10',
        '2026-11-11',
        '2026-11-12',
      ])
    })

    it('shows the month padded to whole weeks: November 1 to December 5', async () => {
      await render(<Month />)
      const cells = gridcells()

      expect(cells).toHaveLength(35)
      expect(cells[0].dataset.testid).toBe('cell-2026-11-01')
      expect(cells[34].dataset.testid).toBe('cell-2026-12-05')
    })

    it('shows six weeks with fixedWeeks', async () => {
      await render(<Month rootProps={{ fixedWeeks: true }} />)
      const cells = gridcells()

      expect(cells).toHaveLength(42)
      expect(cells[41].dataset.testid).toBe('cell-2026-12-12')
    })

    it('shows agendaDays days from the date in agenda', async () => {
      await render(<Agenda rootProps={{ agendaDays: 3 }} />)

      expect(
        Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="agenda-day-"]')).map(
          (element) => element.dataset.testid,
        ),
      ).toEqual(['agenda-day-2026-11-10', 'agenda-day-2026-11-11', 'agenda-day-2026-11-12'])
    })

    it.each([
      { view: 'day', text: () => fullDateText(TODAY) },
      { view: 'week', text: () => rangeText('2026-11-08', '2026-11-14') },
      { view: 'workWeek', text: () => rangeText('2026-11-09', '2026-11-13') },
      { view: 'month', text: () => monthText(TODAY) },
      { view: 'agenda', text: () => rangeText('2026-11-10', '2026-11-16') },
    ])('renders the Heading of $view', async ({ view, text }) => {
      await render(<SchedulerFixture rootProps={{ defaultView: view }} />)

      expect(heading().textContent).toBe(text())
    })

    it.each([
      { view: 'day', next: '2026-11-11', previous: '2026-11-09' },
      { view: 'week', next: '2026-11-17', previous: '2026-11-03' },
      { view: 'workWeek', next: '2026-11-17', previous: '2026-11-03' },
      { view: 'month', next: '2026-12-10', previous: '2026-10-10' },
      { view: 'agenda', next: '2026-11-17', previous: '2026-11-03' },
    ])(
      'moves the date in $view to $next with next-press and to $previous with previous-press',
      async ({ view, next, previous }) => {
        const onDateChange = vi.fn()
        const { user } = await render(
          <SchedulerFixture rootProps={{ defaultView: view, onDateChange }} />,
        )

        await user.click(nextButton())
        await user.click(prevButton())
        await user.click(prevButton())

        expect(values(onDateChange)).toEqual([next, TODAY, previous])
        expect(reasons(onDateChange)).toEqual(['next-press', 'previous-press', 'previous-press'])
      },
    )

    it('shows the next range after NextButton', async () => {
      const { user } = await render(<Week />)

      await user.click(nextButton())

      expect(headerDays()[0]).toBe('2026-11-15')
      expect(heading().textContent).toBe(rangeText('2026-11-15', '2026-11-21'))
    })

    it('sets the date to today with today-press', async () => {
      const onDateChange = vi.fn()
      const { user } = await render(
        <Week rootProps={{ defaultDate: '2026-12-24', onDateChange }} />,
      )
      expect(headerDays()[0]).toBe('2026-12-20')

      await user.click(todayButton())

      expect(values(onDateChange)).toEqual([TODAY])
      expect(reasons(onDateChange)).toEqual(['today-press'])
      expect(headerDays()).toEqual(WEEK_DAYS)
    })

    it('keeps the range when onDateChange cancels the change', async () => {
      const onDateChange = vi.fn((_date: string, details: any) => details.cancel())
      const { user } = await render(<Week rootProps={{ onDateChange }} />)

      await user.click(nextButton())

      expect(onDateChange).toHaveBeenCalledTimes(1)
      expect(headerDays()).toEqual(WEEK_DAYS)
      expect(heading().textContent).toBe(rangeText('2026-11-08', '2026-11-14'))
    })

    it.each([
      { button: 'next', date: '2027-02-28' },
      { button: 'prev', date: '2026-12-31' },
    ])('moves a month from January 31 with $button to $date', async ({ button, date }) => {
      const onDateChange = vi.fn()
      const { user } = await render(
        <Month rootProps={{ defaultDate: '2027-01-31', onDateChange }} />,
      )

      await user.click(screen.getByTestId(button))

      expect(values(onDateChange)).toEqual([date])
      expect(heading().textContent).toBe(monthText(date))
    })

    it('changes the date with actionsRef’s next, previous, today and goTo with imperative-action', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onDateChange = vi.fn()
      await render(<Week rootProps={{ actionsRef, onDateChange }} />)

      await act(() => actionsRef.current!.next())
      await act(() => actionsRef.current!.today())
      await act(() => actionsRef.current!.previous())
      await act(() => actionsRef.current!.goTo('2027-03-03'))

      expect(values(onDateChange)).toEqual(['2026-11-17', TODAY, '2026-11-03', '2027-03-03'])
      expect(reasons(onDateChange)).toEqual([
        'imperative-action',
        'imperative-action',
        'imperative-action',
        'imperative-action',
      ])
      expect(headerDays()[0]).toBe('2027-02-28')
    })

    it('changes the view with actionsRef.setView with imperative-action', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onViewChange = vi.fn()
      await render(<Week rootProps={{ actionsRef, onViewChange }} />)

      await act(() => actionsRef.current!.setView('day'))

      expect(values(onViewChange)).toEqual(['day'])
      expect(reasons(onViewChange)).toEqual(['imperative-action'])
      expect(grid()).toHaveAttribute('data-view', 'day')
      expect(root()).toHaveAttribute('data-view', 'day')
      expect(headerDays()).toEqual([TODAY])
    })

    it('keeps a controlled view that its owner does not change', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onViewChange = vi.fn()
      await render(<Week rootProps={{ actionsRef, view: 'week', onViewChange }} />)

      await act(() => actionsRef.current!.setView('day'))

      expect(onViewChange).toHaveBeenCalledTimes(1)
      expect(grid()).toHaveAttribute('data-view', 'week')
      expect(headerDays()).toEqual(WEEK_DAYS)
    })

    it('follows a controlled view and date set from outside', async () => {
      const { user } = await render(<Controlled />)

      await user.click(screen.getByTestId('set-date'))
      expect(headerDays()[0]).toBe('2026-11-29')

      await user.click(screen.getByTestId('set-day'))
      expect(headerDays()).toEqual(['2026-12-01'])
      expect(grid()).toHaveAttribute('data-view', 'day')
    })

    it('keeps a controlled date that its owner does not change', async () => {
      const onDateChange = vi.fn()
      const { user } = await render(<Controlled frozen rootProps={{ onDateChange }} />)

      await user.click(nextButton())

      expect(values(onDateChange)).toEqual(['2026-11-17'])
      expect(headerDays()).toEqual(WEEK_DAYS)
    })
  })

  describe('segments', () => {
    it('splits an event past midnight into one segment per day, clipped at the end and at the start', async () => {
      await render(<Overnight />)
      // The rows come in time order, so the second day's 00:00 segment comes first in the DOM.
      const [first, second] = segments('late').sort((a, b) =>
        a.dataset.date!.localeCompare(b.dataset.date!),
      )

      expect(segments('late')).toHaveLength(2)
      expect(first.parentElement).toBe(slot(TUE('22:00')))
      expect(first).toHaveAttribute('data-clipped-end')
      expect(first).not.toHaveAttribute('data-clipped-start')
      expect(second.parentElement).toBe(slot(WED('00:00')))
      expect(second).toHaveAttribute('data-clipped-start')
      expect(second).not.toHaveAttribute('data-clipped-end')
      expect(layoutOf(first).span).toBe(2)
      expect(layoutOf(second).span).toBe(2)
      expect(OVERNIGHT_EVENT.end.startsWith('2026-11-11')).toBe(true)
    })

    it('clips an event that starts before the window at the window and flags data-clipped-start', async () => {
      await render(<Window />)

      expect(segments('early')).toHaveLength(1)
      expect(event('early').parentElement).toBe(slot(TUE('08:00')))
      expect(event('early')).toHaveAttribute('data-clipped-start')
      expect(event('early')).not.toHaveAttribute('data-clipped-end')
      expect(layoutOf(event('early'))).toEqual({ column: 0, columns: 1, offset: 0, span: 2 })
    })

    it('draws no segment for an event wholly outside the window', async () => {
      await render(<Window />)

      expect(queryEvent('early')).not.toBe(null)
      expect(queryEvent('dawn')).toBe(null)
    })

    it('lists an event outside the window in the Agenda', async () => {
      await render(<Window rootProps={{ defaultView: 'agenda' }} />)

      expect(
        screen.getByTestId(`agenda-day-${TODAY}`).querySelector('[data-testid="event-dawn"]'),
      ).not.toBe(null)
    })

    it('draws a zero-length event one slot tall', async () => {
      await render(<Window />)

      expect(event('ping').parentElement).toBe(slot(TUE('11:00')))
      expect(layoutOf(event('ping')).span).toBe(1)
    })

    it('shows a one-day all-day event whose end is the next day on that day only', async () => {
      await render(<Week />)

      expect(segments('offsite')).toHaveLength(1)
      expect(event('offsite').parentElement).toBe(allDay('2026-11-12'))
      expect(allDay('2026-11-13').querySelector('[role="button"]')).toBe(null)
    })

    it('shows an all-day event whose end equals its start on that one day', async () => {
      await render(
        <Week
          events={[
            {
              id: 'holiday',
              title: 'Holiday',
              start: '2026-11-11',
              end: '2026-11-11',
              allDay: true,
            },
          ]}
        />,
      )

      expect(segments('holiday')).toHaveLength(1)
      expect(event('holiday').parentElement).toBe(allDay('2026-11-11'))
    })

    it('shows a three-day all-day event as one segment per day', async () => {
      await render(
        <Week
          events={[
            { id: 'trip', title: 'Trip', start: '2026-11-11', end: '2026-11-14', allDay: true },
          ]}
        />,
      )

      expect(segments('trip').map((element) => element.parentElement)).toEqual([
        allDay('2026-11-11'),
        allDay('2026-11-12'),
        allDay('2026-11-13'),
      ])
    })

    it('uses the dates of an allDay event given date-times', async () => {
      await render(
        <Week
          events={[
            { id: 'fair', title: 'Fair', start: WED('10:00'), end: WED('11:00'), allDay: true },
          ]}
        />,
      )

      expect(segments('fair')).toHaveLength(1)
      expect(event('fair').parentElement).toBe(allDay('2026-11-11'))
    })

    it('draws nothing for an event outside the range', async () => {
      await render(
        <Week
          events={[
            { id: 'later', title: 'Later', start: '2026-11-20T09:00', end: '2026-11-20T10:00' },
          ]}
        />,
      )

      expect(queryEvent('later')).toBe(null)
    })

    it('keeps the segments of a slot in chronological DOM order', async () => {
      await render(<Week />)
      const order = Array.from(grid().querySelectorAll<HTMLElement>('[role="button"]')).map(
        (element) => element.dataset.testid,
      )

      expect(order).toEqual([
        'event-offsite',
        'event-gym',
        'event-design',
        'event-standup',
        'event-sync',
        'event-lunch',
      ])
    })
  })

  describe('layout', () => {
    it.each([
      { id: 'design', start: TUE('09:00') },
      { id: 'standup', start: TUE('09:30') },
      { id: 'sync', start: TUE('10:00') },
      { id: 'lunch', start: TUE('12:00') },
      { id: 'gym', start: '2026-11-09T08:00' },
    ] as const)(
      'places $id in its start slot with the packed column, offset and span',
      async ({ id, start }) => {
        await render(<Week />)

        expect(event(id).parentElement).toBe(slot(start))
        expect(layoutOf(event(id))).toEqual(WEEK_LAYOUT[id])
      },
    )

    it('gives the handles the Event’s variables', async () => {
      await render(<Week />)

      for (const handle of [moveHandle('standup'), resizeStart('standup'), resizeEnd('standup')]) {
        expect(layoutOf(handle)).toEqual(WEEK_LAYOUT.standup)
      }
    })

    it('gives an event starting inside a slot a fractional offset', async () => {
      await render(
        <Week events={[{ id: 'call', title: 'Call', start: TUE('09:10'), end: TUE('09:40') }]} />,
      )

      expect(event('call').parentElement).toBe(slot(TUE('09:00')))
      expect(layoutOf(event('call')).offset).toBeCloseTo(1 / 3, 3)
      expect(layoutOf(event('call')).span).toBeCloseTo(1, 3)
    })

    it('lets touching events share a column', async () => {
      await render(
        <Week
          events={[
            { id: 'a', title: 'A', start: WED('09:00'), end: WED('10:00') },
            { id: 'b', title: 'B', start: WED('10:00'), end: WED('11:00') },
          ]}
        />,
      )

      expect(layoutOf(event('a'))).toEqual({ column: 0, columns: 1, offset: 0, span: 2 })
      expect(layoutOf(event('b'))).toEqual({ column: 0, columns: 1, offset: 0, span: 2 })
    })

    it('puts the longer of two events with one start in the first column', async () => {
      await render(
        <Week
          events={[
            { id: 'short', title: 'Short', start: WED('09:00'), end: WED('09:30') },
            { id: 'long', title: 'Long', start: WED('09:00'), end: WED('11:00') },
          ]}
        />,
      )

      expect(layoutOf(event('long')).column).toBe(0)
      expect(layoutOf(event('short')).column).toBe(1)
      expect(layoutOf(event('short')).columns).toBe(2)
    })

    it.skipIf(isJSDOM)(
      'draws the overlapping events side by side and the touching one below',
      async () => {
        await render(<Week />)
        const design = event('design').getBoundingClientRect()
        const standup = event('standup').getBoundingClientRect()
        const sync = event('sync').getBoundingClientRect()

        expect(standup.left).toBeGreaterThanOrEqual(design.right - 0.5)
        expect(Math.abs(design.width - 50)).toBeLessThan(1)
        expect(Math.abs(sync.left - standup.left)).toBeLessThan(0.5)
        expect(sync.top).toBeGreaterThanOrEqual(standup.bottom - 0.5)
        expect(Math.abs(design.height - 60)).toBeLessThan(1)
      },
    )
  })

  describe('keys', () => {
    it('puts the tab stop on today’s slot holding now', async () => {
      await render(<Week />)

      expect(tabStops()).toEqual([`slot-${TUE('09:00')}`])
    })

    it('puts the tab stop on today’s first visible slot when now is outside the window', async () => {
      await render(<Week rootProps={{ now: TUE('16:00') }} />)

      expect(tabStops()).toEqual([`slot-${TUE('08:00')}`])
    })

    it('puts the tab stop on the first slot of the first day when today is outside the range', async () => {
      await render(<Week rootProps={{ defaultDate: '2026-11-17' }} />)

      expect(tabStops()).toEqual(['slot-2026-11-15T08:00'])
    })

    it.each([
      { key: 'ArrowRight', init: {}, target: WED('09:00') },
      { key: 'ArrowLeft', init: {}, target: '2026-11-09T09:00' },
      { key: 'ArrowDown', init: {}, target: TUE('09:30') },
      { key: 'ArrowUp', init: {}, target: TUE('08:30') },
      { key: 'Home', init: {}, target: '2026-11-08T09:00' },
      { key: 'End', init: {}, target: '2026-11-14T09:00' },
      { key: 'Home', init: { ctrlKey: true }, target: '2026-11-08T08:00' },
      { key: 'End', init: { ctrlKey: true }, target: '2026-11-14T13:30' },
    ])('moves focus and the tab stop with $key $init to $target', async ({ key, init, target }) => {
      await render(<Week />)
      await focus(slot(TUE('09:00')))

      await pressKey(key, init)

      expect(slot(target)).toHaveFocus()
      expect(tabStops()).toEqual([`slot-${target}`])
      expect(slot(target)).toHaveAttribute('data-highlighted')
      expect(slot(TUE('09:00'))).not.toHaveAttribute('data-highlighted')
    })

    it('stays at the edges: Left and Up on the first slot, Right and Down on the last', async () => {
      await render(<Week />)
      await focus(slot('2026-11-08T08:00'))

      await pressKey('ArrowLeft')
      expect(slot('2026-11-08T08:00')).toHaveFocus()

      await pressKey('End', { ctrlKey: true })
      expect(slot('2026-11-14T13:30')).toHaveFocus()
      await pressKey('ArrowRight')
      expect(slot('2026-11-14T13:30')).toHaveFocus()
      await pressKey('ArrowDown')
      expect(slot('2026-11-14T13:30')).toHaveFocus()
    })

    it('swaps Left and Right in rtl', async () => {
      await render(<Rtl />)
      await focus(slot(TUE('09:00')))

      await pressKey('ArrowRight')
      expect(slot('2026-11-09T09:00')).toHaveFocus()

      await pressKey('ArrowLeft')
      await pressKey('ArrowLeft')
      expect(slot(WED('09:00'))).toHaveFocus()
    })

    it('moves to the next and previous range at the same slot with Page Down and Page Up, with keyboard', async () => {
      const onDateChange = vi.fn()
      await render(<Week rootProps={{ onDateChange }} />)
      await focus(slot(TUE('09:30')))

      await pressKey('PageDown')
      expect(values(onDateChange)).toEqual(['2026-11-17'])
      expect(reasons(onDateChange)).toEqual(['keyboard'])
      await waitFor(() => {
        expect(slot('2026-11-17T09:30')).toHaveFocus()
      })

      await pressKey('PageUp')
      await waitFor(() => {
        expect(slot(TUE('09:30'))).toHaveFocus()
      })
      expect(values(onDateChange)).toEqual(['2026-11-17', TODAY])
    })

    it('skips unavailable slots', async () => {
      await render(<Unavailable />)
      await focus(slot(WED('11:30')))

      await pressKey('ArrowDown')

      expect(slot(WED('13:00'))).toHaveFocus()
    })

    it('keeps one tabindex="0" in the Grid after moving', async () => {
      await render(<Week />)
      await focus(slot(TUE('09:00')))

      await pressKey('ArrowRight')
      await pressKey('ArrowDown')

      expect(tabStops()).toEqual([`slot-${WED('09:30')}`])
      expect(event('design')).toHaveAttribute('tabindex', '-1')
    })

    it('keeps the grid keys on an Event and on a handle that is not grabbed', async () => {
      await render(<Week />)

      await focus(event('design'))
      await pressKey('ArrowRight')
      expect(slot(WED('09:00'))).toHaveFocus()

      await focus(moveHandle('standup'))
      await pressKey('ArrowDown')
      expect(slot(TUE('10:00'))).toHaveFocus()
    })

    it('handles nothing with focus in an input inside an Event', async () => {
      await render(
        <Week
          eventContent={(entry: SchedulerEvent) =>
            entry.id === 'lunch' ? <input data-testid="note" aria-label="Note" /> : entry.title
          }
        />,
      )
      const input = screen.getByTestId('note')
      await focus(input)

      const notPrevented = await pressKey('ArrowDown')

      expect(input).toHaveFocus()
      expect(notPrevented).toBe(true)
    })

    it('handles nothing while composing', async () => {
      await render(<Week />)
      await focus(slot(TUE('09:00')))

      expect(composingKey(slot(TUE('09:00')), 'ArrowRight')).toBe(true)
      await pressKey('ArrowRight', { isComposing: true })

      expect(slot(TUE('09:00'))).toHaveFocus()
    })

    it('handles nothing after a handler before it called preventDefault()', async () => {
      await render(
        <Week
          slotProps={{
            [TUE('09:00')]: { onKeyDown: (keyEvent: KeyboardEvent) => keyEvent.preventDefault() },
          }}
        />,
      )
      await focus(slot(TUE('09:00')))

      await pressKey('ArrowRight')

      expect(slot(TUE('09:00'))).toHaveFocus()
    })

    it('handles neither Alt nor Ctrl with an arrow', async () => {
      await render(<Week />)
      await focus(slot(TUE('09:00')))

      expect(await pressKey('ArrowRight', { altKey: true })).toBe(true)
      expect(await pressKey('ArrowRight', { ctrlKey: true })).toBe(true)

      expect(slot(TUE('09:00'))).toHaveFocus()
    })

    it('tabs from the active slot to its Event, then its handles, then out of the Grid', async () => {
      const { user } = await render(<Week />)
      await focus(slot(TUE('09:00')))

      await user.tab()
      expect(event('design')).toHaveFocus()
      await user.tab()
      expect(moveHandle('design')).toHaveFocus()
      await user.tab()
      expect(resizeStart('design')).toHaveFocus()
      await user.tab()
      expect(resizeEnd('design')).toHaveFocus()
      await user.tab()
      expect(after()).toHaveFocus()
    })

    it('moves the tab stop to the slot of a focused Event', async () => {
      await render(<Week />)

      await focus(event('lunch'))

      expect(tabStops()).toEqual([`slot-${TUE('12:00')}`])
      expect(event('lunch')).toHaveAttribute('tabindex', '0')
    })

    it('makes each agenda Event a Tab stop in order', async () => {
      const { user } = await render(<Agenda />)
      await focus(nextButton())

      await user.tab()
      expect(event('standup')).toHaveFocus()
      await user.tab()
      expect(event('offsite')).toHaveFocus()
      await user.tab()
      expect(event('brunch')).toHaveFocus()
      await user.tab()
      expect(after()).toHaveFocus()
    })

    describe('month grid', () => {
      it('puts the tab stop on today’s cell', async () => {
        await render(<Month />)

        expect(tabStops()).toEqual([`cell-${TODAY}`])
      })

      it.each([
        { key: 'ArrowRight', init: {}, target: '2026-11-11' },
        { key: 'ArrowLeft', init: {}, target: '2026-11-09' },
        { key: 'ArrowDown', init: {}, target: '2026-11-17' },
        { key: 'ArrowUp', init: {}, target: '2026-11-03' },
        { key: 'Home', init: {}, target: '2026-11-08' },
        { key: 'End', init: {}, target: '2026-11-14' },
        { key: 'Home', init: { ctrlKey: true }, target: '2026-11-01' },
        { key: 'End', init: { ctrlKey: true }, target: '2026-12-05' },
      ])('moves focus with $key $init to $target', async ({ key, init, target }) => {
        await render(<Month />)
        await focus(cell(TODAY))

        await pressKey(key, init)

        expect(cell(target)).toHaveFocus()
        expect(tabStops()).toEqual([`cell-${target}`])
      })

      it('moves a month with Page Down and a year with Shift+Page Down, with keyboard, focus following', async () => {
        const onDateChange = vi.fn()
        await render(<Month rootProps={{ onDateChange }} />)
        await focus(cell(TODAY))

        await pressKey('PageDown')
        await waitFor(() => {
          expect(cell('2026-12-10')).toHaveFocus()
        })
        await pressKey('PageDown', { shiftKey: true })
        await waitFor(() => {
          expect(cell('2027-12-10')).toHaveFocus()
        })

        expect(values(onDateChange)).toEqual(['2026-12-10', '2027-12-10'])
        expect(reasons(onDateChange)).toEqual(['keyboard', 'keyboard'])
      })

      it('changes the month when an arrow leaves the grid', async () => {
        const onDateChange = vi.fn()
        await render(<Month rootProps={{ onDateChange }} />)
        await focus(cell('2026-12-05'))

        await pressKey('ArrowDown')

        expect(values(onDateChange)).toEqual(['2026-12-12'])
        expect(reasons(onDateChange)).toEqual(['keyboard'])
        await waitFor(() => {
          expect(cell('2026-12-12')).toHaveFocus()
        })
      })

      it('swaps Left and Right in rtl', async () => {
        await render(<Rtl rootProps={{ defaultView: 'month' }} events={MONTH_EVENTS} />)
        await focus(cell(TODAY))

        await pressKey('ArrowRight')

        expect(cell('2026-11-09')).toHaveFocus()
      })
    })
  })

  describe('selection', () => {
    it('commits defaultEventDuration from the focused slot on Enter, with keyboard', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange }} />)
      await focus(slot(WED('10:00')))

      await pressKey('Enter')

      expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('11:00') }])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(slot(WED('10:00'))).toHaveFocus()
    })

    it('commits on Space as well', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange, defaultEventDuration: 30 }} />)
      await focus(slot(WED('10:00')))

      await pressKey(' ')

      expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('10:30') }])
    })

    it('marks the committed slots with data-selected and aria-selected="true"', async () => {
      await render(<Week />)
      await focus(slot(WED('10:00')))
      expect(selectedSlots()).toEqual([])

      await pressKey('Enter')

      expect(selectedSlots()).toEqual([`slot-${WED('10:00')}`, `slot-${WED('10:30')}`])
      expect(slot(WED('10:00'))).toHaveAttribute('aria-selected', 'true')
      expect(slot(WED('10:30'))).toHaveAttribute('aria-selected', 'true')
      expect(slot(WED('11:00'))).toHaveAttribute('aria-selected', 'false')
    })

    it('extends a pending range with Shift+Down and commits it with Enter, once', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange }} />)
      await focus(slot(WED('10:00')))

      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('ArrowDown', { shiftKey: true })
      expect(previewSlots()).toEqual([
        `slot-${WED('10:00')}`,
        `slot-${WED('10:30')}`,
        `slot-${WED('11:00')}`,
      ])
      expect(root()).toHaveAttribute('data-selecting')
      expect(placeholder()).toHaveAttribute('data-kind', 'select')
      expect(onValueChange).not.toHaveBeenCalled()

      await pressKey('Enter')

      expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('11:30') }])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(previewSlots()).toEqual([])
      expect(root()).not.toHaveAttribute('data-selecting')
    })

    it('shrinks a pending range with Shift+Up back towards its anchor', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange }} />)
      await focus(slot(WED('10:00')))

      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('ArrowUp', { shiftKey: true })
      await pressKey('Enter')

      expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('11:00') }])
    })

    it('selects a day on Enter in an all-day cell and extends days with Shift+Right', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange }} />)
      await focus(allDay('2026-11-11'))

      await pressKey('Enter')
      await pressKey('ArrowRight', { shiftKey: true })
      await pressKey('ArrowRight', { shiftKey: true })
      await pressKey('Enter')

      expect(values(onValueChange)).toEqual([
        { start: '2026-11-11', end: '2026-11-12' },
        { start: '2026-11-11', end: '2026-11-14' },
      ])
    })

    it('selects a day on Enter in a month cell', async () => {
      const onValueChange = vi.fn()
      await render(<Month rootProps={{ onValueChange }} />)
      await focus(cell('2026-11-11'))

      await pressKey('Enter')

      expect(values(onValueChange)).toEqual([{ start: '2026-11-11', end: '2026-11-12' }])
      expect(cell('2026-11-11')).toHaveAttribute('data-selected')
    })

    it('clears a pending range on Escape, prevented, and commits nothing', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange }} />)
      await focus(slot(WED('10:00')))
      await pressKey('ArrowDown', { shiftKey: true })
      expect(previewSlots()).toHaveLength(2)

      const notPrevented = await pressKey('Escape')

      expect(notPrevented).toBe(false)
      expect(previewSlots()).toEqual([])
      expect(placeholder()).toBe(null)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('neither handles nor prevents Escape with nothing pending', async () => {
      await render(<Week />)
      await focus(slot(WED('10:00')))

      expect(await pressKey('Escape')).toBe(true)
    })

    it('does not commit a range over an unavailable slot', async () => {
      const onValueChange = vi.fn()
      await render(<Unavailable rootProps={{ onValueChange }} />)

      await focus(slot(WED('11:30')))
      await pressKey('Enter')
      expect(onValueChange).not.toHaveBeenCalled()

      await focus(slot(WED('10:30')))
      await pressKey('Enter')
      expect(values(onValueChange)).toEqual([{ start: WED('10:30'), end: WED('11:30') }])
    })

    it('marks an unavailable slot aria-disabled and data-unavailable, without aria-selected', async () => {
      await render(<Unavailable />)

      expect(slot(WED('12:00'))).toHaveAttribute('aria-disabled', 'true')
      expect(slot(WED('12:00'))).toHaveAttribute('data-unavailable')
      expect(slot(WED('12:00'))).not.toHaveAttribute('aria-selected')
      expect(slot(WED('11:30'))).not.toHaveAttribute('aria-disabled')
      expect(slot(WED('11:30'))).toHaveAttribute('aria-selected', 'false')
      expect(allDay('2026-11-11')).not.toHaveAttribute('data-unavailable')
    })

    it('passes each slot’s start and end to isSlotUnavailable', async () => {
      const isSlotUnavailable = vi.fn(() => false)
      await render(<Week rootProps={{ isSlotUnavailable }} />)

      expect(isSlotUnavailable).toHaveBeenCalledWith(WED('10:00'), WED('10:30'))
      expect(isSlotUnavailable).toHaveBeenCalledWith('2026-11-11', '2026-11-12')
    })

    it('selects nothing when read-only', async () => {
      const onValueChange = vi.fn()
      await render(<ReadOnly rootProps={{ onValueChange }} />)
      await focus(slot(WED('10:00')))

      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('Enter')

      expect(previewSlots()).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('shows a controlled value and clears it when its owner sets null', async () => {
      const { user } = await render(
        <Controlled initialValue={{ start: WED('10:00'), end: WED('11:00') }} />,
      )
      expect(selectedSlots()).toEqual([`slot-${WED('10:00')}`, `slot-${WED('10:30')}`])

      await user.click(screen.getByTestId('set-null'))

      expect(selectedSlots()).toEqual([])
    })

    it('selects and clears with actionsRef’s selectRange and clearSelection, with imperative-action', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ actionsRef, onValueChange }} />)

      await act(() => actionsRef.current!.selectRange({ start: WED('11:00'), end: WED('12:00') }))
      expect(selectedSlots()).toEqual([`slot-${WED('11:00')}`, `slot-${WED('11:30')}`])
      await act(() => actionsRef.current!.clearSelection())

      expect(values(onValueChange)).toEqual([{ start: WED('11:00'), end: WED('12:00') }, null])
      expect(reasons(onValueChange)).toEqual(['imperative-action', 'imperative-action'])
      expect(selectedSlots()).toEqual([])
    })

    it.skipIf(isJSDOM)(
      'commits defaultEventDuration from a clicked slot, with pointer',
      async () => {
        const onValueChange = vi.fn()
        const { user } = await render(<Week rootProps={{ onValueChange }} />)

        await user.click(slot(WED('10:00')))

        expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('11:00') }])
        expect(reasons(onValueChange)).toEqual(['pointer'])
      },
    )

    it.skipIf(isJSDOM)('commits a dragged range once, at pointerup, with drag', async () => {
      const capture = stubPointerCapture()
      const onValueChange = vi.fn()
      try {
        await render(<Week rootProps={{ onValueChange }} />)
        const gesture = await press(slot(WED('10:00')))
        await gesture.moveTo(slot(WED('10:30')))
        await gesture.moveTo(slot(WED('11:00')))

        expect(previewSlots()).toEqual([
          `slot-${WED('10:00')}`,
          `slot-${WED('10:30')}`,
          `slot-${WED('11:00')}`,
        ])
        expect(onValueChange).not.toHaveBeenCalled()

        await gesture.release()

        expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('11:30') }])
        expect(reasons(onValueChange)).toEqual(['drag'])
      } finally {
        capture.restore()
      }
    })

    it.skipIf(isJSDOM)('commits nothing for a drag over an unavailable slot', async () => {
      const capture = stubPointerCapture()
      const onValueChange = vi.fn()
      try {
        await render(<Unavailable rootProps={{ onValueChange }} />)
        const gesture = await press(slot(WED('11:00')))
        await gesture.moveTo(slot(WED('12:30')))
        await gesture.release()

        expect(onValueChange).not.toHaveBeenCalled()
      } finally {
        capture.restore()
      }
    })

    it.skipIf(isJSDOM)('selects nothing and calls onAction for a click on an Event', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(<Week rootProps={{ onValueChange }} onAction={onAction} />)

      await user.click(event('lunch'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][1].reason).toBe('pointer')
    })

    it.skipIf(isJSDOM)('selects nothing for a click when read-only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<ReadOnly rootProps={{ onValueChange }} />)

      await user.click(slot(WED('10:00')))

      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('grab', () => {
    it('picks up on Enter: aria-pressed, data-grabbed, data-moving, a move Placeholder', async () => {
      await render(<Week />)
      expect(placeholder()).toBe(null)

      await pickUp(moveHandle('standup'))

      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'true')
      expect(moveHandle('standup')).toHaveAttribute('data-grabbed')
      expect(event('standup')).toHaveAttribute('data-grabbed')
      expect(event('standup')).toHaveAttribute('data-moving')
      expect(root()).toHaveAttribute('data-moving')
      expect(placeholderSlot()).toBe(`slot-${TUE('09:30')}`)
      expect(placeholder()).toHaveAttribute('data-kind', 'move')
      expect(layoutOf(placeholder()!).offset).toBe(0)
      expect(layoutOf(placeholder()!).span).toBe(1)
      // The Event stays where it is.
      expect(event('standup').parentElement).toBe(slot(TUE('09:30')))
    })

    it.each([
      { key: 'ArrowLeft', start: WED('09:30') },
      { key: 'ArrowRight', start: '2026-11-09T09:30' },
    ])('moves the grabbed event in the direction of $key in rtl', async ({ key, start }) => {
      const onEventChange = vi.fn()
      await render(<Rtl rootProps={{ onEventChange }} />)
      await pickUp(screen.getByRole('button', { name: `Move event ${eventName(STANDUP)}` }))
      await pressKey(key)
      const preview = document.querySelector('[data-kind="move"]')?.closest('[role="gridcell"]')
      expect(preview).toHaveAttribute('aria-label', slotName(start))
      await pressKey('Enter')
      expect(values(onEventChange)).toMatchObject([{ id: 'standup', start }])
    })

    it('picks up on Space', async () => {
      await render(<Week />)
      await focus(moveHandle('standup'))

      await pressKey(' ')

      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'true')
    })

    it.each([
      {
        key: 'ArrowDown',
        init: {},
        start: TUE('09:45'),
        end: TUE('10:15'),
        at: TUE('09:30'),
        offset: 0.5,
      },
      {
        key: 'ArrowDown',
        init: { shiftKey: true },
        start: TUE('10:30'),
        end: TUE('11:00'),
        at: TUE('10:30'),
        offset: 0,
      },
      {
        key: 'ArrowUp',
        init: {},
        start: TUE('09:15'),
        end: TUE('09:45'),
        at: TUE('09:00'),
        offset: 0.5,
      },
      {
        key: 'ArrowRight',
        init: {},
        start: WED('09:30'),
        end: WED('10:00'),
        at: WED('09:30'),
        offset: 0,
      },
      {
        key: 'ArrowLeft',
        init: {},
        start: '2026-11-09T09:30',
        end: '2026-11-09T10:00',
        at: '2026-11-09T09:30',
        offset: 0,
      },
      { key: 'End', init: {}, start: TUE('13:30'), end: TUE('14:00'), at: TUE('13:30'), offset: 0 },
      {
        key: 'Home',
        init: {},
        start: TUE('08:00'),
        end: TUE('08:30'),
        at: TUE('08:00'),
        offset: 0,
      },
    ])(
      'moves the Placeholder with $key $init and drops $start to $end with keyboard',
      async ({ key, init, start, end, at, offset }) => {
        const onEventChange = vi.fn()
        await render(<Week rootProps={{ onEventChange }} />)
        await pickUp(moveHandle('standup'))

        const notPrevented = await pressKey(key, init)

        expect(notPrevented).toBe(false)
        expect(placeholderSlot()).toBe(`slot-${at}`)
        expect(layoutOf(placeholder()!).offset).toBeCloseTo(offset, 3)
        expect(moveHandle('standup')).toHaveFocus()
        expect(onEventChange).not.toHaveBeenCalled()

        await pressKey('Enter')

        expect(values(onEventChange)).toEqual([
          {
            id: 'standup',
            kind: 'move',
            start,
            end,
            previous: { start: STANDUP.start, end: STANDUP.end },
          },
        ])
        expect(reasons(onEventChange)).toEqual(['keyboard'])
        expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'false')
        expect(moveHandle('standup')).toHaveFocus()
        expect(placeholder()).toBe(null)
      },
    )

    it('does not take a step that would leave the window', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('lunch'))

      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ start: TUE('13:00'), end: TUE('14:00') }),
      ])
    })

    it('does not take a step that would leave the range', async () => {
      const onEventChange = vi.fn()
      await render(
        <Week
          events={[
            { id: 'sat', title: 'Saturday', start: '2026-11-14T09:00', end: '2026-11-14T10:00' },
          ]}
          rootProps={{ onEventChange }}
        />,
      )
      await pickUp(moveHandle('sat'))

      await pressKey('ArrowRight')
      await pressKey('ArrowUp')
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ start: '2026-11-14T08:45', end: '2026-11-14T09:45' }),
      ])
    })

    it('calls nothing for a drop where the event started', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowDown')
      await pressKey('ArrowUp')
      await pressKey('Enter')

      expect(onEventChange).not.toHaveBeenCalled()
      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'false')
    })

    it('moves an all-day event by whole days', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('offsite'))
      expect(placeholderSlot()).toBe('all-day-2026-11-12')

      await pressKey('ArrowRight')
      expect(placeholderSlot()).toBe('all-day-2026-11-13')
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        {
          id: 'offsite',
          kind: 'move',
          start: '2026-11-13',
          end: '2026-11-14',
          previous: { start: OFFSITE.start, end: OFFSITE.end },
        },
      ])
    })

    it('resizes the end by snapDuration and stops one snap after the start', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(resizeEnd('standup'))
      expect(event('standup')).toHaveAttribute('data-resizing')
      expect(root()).toHaveAttribute('data-resizing')
      expect(placeholder()).toHaveAttribute('data-kind', 'resize')

      await pressKey('ArrowUp')
      expect(layoutOf(placeholder()!).span).toBeCloseTo(0.5, 3)
      expect(await pressKey('ArrowUp')).toBe(false)
      expect(layoutOf(placeholder()!).span).toBeCloseTo(0.5, 3)
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        {
          id: 'standup',
          kind: 'resize-end',
          start: STANDUP.start,
          end: TUE('09:45'),
          previous: { start: STANDUP.start, end: STANDUP.end },
        },
      ])
      expect(reasons(onEventChange)).toEqual(['keyboard'])
    })

    it('resizes the start and stops one snap before the end', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(resizeStart('standup'))

      await pressKey('ArrowDown')
      await pressKey('ArrowDown')
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ kind: 'resize-start', start: TUE('09:45'), end: STANDUP.end }),
      ])
    })

    it('resizes by largeStep with Shift', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(resizeEnd('standup'))

      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ kind: 'resize-end', start: STANDUP.start, end: TUE('11:00') }),
      ])
    })

    it('puts a resized edge at the window’s end with End and its start with Home', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      await pickUp(resizeEnd('standup'))
      await pressKey('End')
      await pressKey('Enter')
      await pickUp(resizeStart('lunch'))
      await pressKey('Home')
      await pressKey('Enter')

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ id: 'standup', kind: 'resize-end', end: TUE('14:00') }),
        expect.objectContaining({ id: 'lunch', kind: 'resize-start', start: TUE('08:00') }),
      ])
    })

    it('does nothing with Left and Right while resizing', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(resizeEnd('standup'))

      await pressKey('ArrowRight')
      expect(placeholderSlot()).toBe(`slot-${TUE('09:30')}`)
      await pressKey('Enter')

      expect(onEventChange).not.toHaveBeenCalled()
    })

    it('cancels on Escape: prevented, “Move canceled”, nothing called', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('standup'))
      await pressKey('ArrowDown')

      const notPrevented = await pressKey('Escape')

      expect(notPrevented).toBe(false)
      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'false')
      expect(moveHandle('standup')).not.toHaveAttribute('data-grabbed')
      expect(event('standup')).not.toHaveAttribute('data-moving')
      expect(root()).not.toHaveAttribute('data-moving')
      expect(placeholder()).toBe(null)
      expect(status()).toBe('Move canceled')
      expect(onEventChange).not.toHaveBeenCalled()
      expect(moveHandle('standup')).toHaveFocus()
    })

    it('neither handles nor prevents Escape on a handle that is not grabbed', async () => {
      await render(<Week />)
      await focus(moveHandle('standup'))

      expect(await pressKey('Escape')).toBe(true)
    })

    it('stops the propagation of Escape, so a surrounding Dialog stays open', async () => {
      await render(<InDialog />)
      await settle()
      await pickUp(moveHandle('standup'))

      await pressKey('Escape')
      await settle()

      expect(screen.getByTestId('dialog-popup')).toBeInTheDocument()
      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'false')
    })

    it('lets Escape reach a surrounding Dialog with nothing pending', async () => {
      await render(<InDialog />)
      await settle()
      await focus(moveHandle('standup'))

      await pressKey('Escape')

      await waitFor(() => {
        expect(screen.queryByTestId('dialog-popup')).toBe(null)
      })
    })

    it('cancels when the grabbed handle loses focus', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('standup'))
      await pressKey('ArrowDown')
      expect(placeholder()).not.toBe(null)

      await focus(after())

      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'false')
      expect(placeholder()).toBe(null)
      expect(event('standup')).not.toHaveAttribute('data-moving')
      expect(onEventChange).not.toHaveBeenCalled()
    })

    it('gives focus back to the same handle of the same event in its new slot once the app’s events render', async () => {
      await render(<Controlled />)
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowRight')
      await pressKey('Enter')

      await waitFor(() => {
        expect(moveHandle('standup').parentElement).toBe(slot(WED('09:30')))
      })
      await waitFor(() => {
        expect(moveHandle('standup')).toHaveFocus()
      })
      expect(tabStops()).toEqual([`slot-${WED('09:30')}`])
    })

    it('gives focus back to the same ResizeHandle after a resize', async () => {
      await render(<Controlled />)
      await pickUp(resizeEnd('standup'))

      await pressKey('ArrowDown')
      await pressKey('Enter')

      await waitFor(() => {
        expect(layoutOf(event('standup')).span).toBeCloseTo(1.5, 3)
      })
      await waitFor(() => {
        expect(resizeEnd('standup')).toHaveFocus()
      })
    })

    it('puts focus on the slot the event was in when the app moves it out of the view', async () => {
      await render(
        <Controlled
          transform={(change) => ({ start: nextWeek(change.start), end: nextWeek(change.end) })}
        />,
      )
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowRight')
      await pressKey('Enter')

      await waitFor(() => {
        expect(queryEvent('standup')).toBe(null)
      })
      await waitFor(() => {
        expect(slot(TUE('09:30'))).toHaveFocus()
      })
    })

    it('leaves the event and the focus where they were, and announces no move, when onEventChange cancels', async () => {
      const onEventChange = vi.fn((_change: any, details: any) => details.cancel())
      await render(<Controlled rootProps={{ onEventChange, labels: { moved: 'moved {title}' } }} />)
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowRight')
      await pressKey('Enter')
      await settle()

      expect(onEventChange).toHaveBeenCalledTimes(1)
      expect(event('standup').parentElement).toBe(slot(TUE('09:30')))
      expect(moveHandle('standup')).toHaveFocus()
      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'false')
      await realWait(350)
      expect(status()).not.toContain('moved')
    })

    it('keeps focus on the handle and the tab stop where it was while grabbed', async () => {
      await render(<Week />)
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowDown')
      await pressKey('ArrowRight')

      expect(moveHandle('standup')).toHaveFocus()
      expect(tabStops()).toEqual([`slot-${TUE('09:00')}`])
    })

    it('marks the Placeholder data-invalid over an unavailable slot and refuses the drop', async () => {
      const onEventChange = vi.fn()
      await render(<Unavailable rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('focus'))

      await pressKey('ArrowDown', { shiftKey: true })
      expect(placeholder()).toHaveAttribute('data-invalid')
      await pressKey('Enter')

      expect(onEventChange).not.toHaveBeenCalled()
      expect(status()).toBe('That time is unavailable')
      expect(moveHandle('focus')).toHaveAttribute('aria-pressed', 'false')
    })

    it('moves with actionsRef.moveEvent, with imperative-action', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ actionsRef, onEventChange }} />)

      await act(() => actionsRef.current!.moveEvent('lunch', WED('12:00'), WED('13:00')))

      expect(values(onEventChange)).toEqual([
        {
          id: 'lunch',
          kind: 'move',
          start: WED('12:00'),
          end: WED('13:00'),
          previous: { start: LUNCH.start, end: LUNCH.end },
        },
      ])
      expect(reasons(onEventChange)).toEqual(['imperative-action'])
    })

    it('focuses an Event with actionsRef.focusEvent', async () => {
      const actionsRef: ActionsRef = { current: null }
      await render(<Week rootProps={{ actionsRef }} />)
      expect(event('lunch')).not.toHaveFocus()

      await act(() => actionsRef.current!.focusEvent('lunch'))

      expect(event('lunch')).toHaveFocus()
    })

    it('sets data-focused on an Event and its handles while focus is on any of them', async () => {
      await render(<Week />)
      expect(event('standup')).not.toHaveAttribute('data-focused')

      await focus(resizeEnd('standup'))

      expect(event('standup')).toHaveAttribute('data-focused')
      expect(moveHandle('standup')).toHaveAttribute('data-focused')
      expect(resizeEnd('standup')).toHaveAttribute('data-focused')
      expect(event('design')).not.toHaveAttribute('data-focused')

      await focus(after())
      expect(event('standup')).not.toHaveAttribute('data-focused')
    })

    it('sets data-hovered on an Event and its handles while the pointer is over any of them', async () => {
      const { user } = await render(<Week />)
      expect(moveHandle('lunch')).not.toHaveAttribute('data-hovered')

      await user.hover(event('lunch'))

      expect(event('lunch')).toHaveAttribute('data-hovered')
      expect(moveHandle('lunch')).toHaveAttribute('data-hovered')
      expect(resizeStart('lunch')).toHaveAttribute('data-hovered')
      expect(event('standup')).not.toHaveAttribute('data-hovered')

      await user.unhover(event('lunch'))
      await user.hover(after())
      expect(moveHandle('lunch')).not.toHaveAttribute('data-hovered')
    })
  })

  describe('a grabbed event the app removes', () => {
    it('ends the grab, says so and changes nothing on a click on a Slot', async () => {
      const onEventChange = vi.fn()
      const { setProps } = await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('standup'))
      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'true')

      await setProps({ events: WEEK_EVENTS.filter((each) => each.id !== 'standup') })
      await settle()
      expect(placeholder()).toBe(null)
      expect(status()).toBe('Move canceled')

      await fireEvent.click(slot('2026-11-12T11:00'))
      expect(onEventChange).not.toHaveBeenCalled()
      expect(screen.queryByText('Standup')).toBe(null)
    })

    it('goes on with the grab when another event is removed', async () => {
      const onEventChange = vi.fn()
      const { setProps } = await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(moveHandle('standup'))

      await setProps({ events: WEEK_EVENTS.filter((each) => each.id !== 'lunch') })
      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'true')
      await fireEvent.click(slot('2026-11-12T11:00'))
      expect(values(onEventChange).map((change) => change.id)).toEqual(['standup'])
    })
  })

  describe('pointer', () => {
    let capture: ReturnType<typeof stubPointerCapture>

    beforeEach(() => {
      capture = stubPointerCapture()
    })

    afterEach(() => {
      capture.restore()
    })

    it.skipIf(isJSDOM)('does nothing for a drag of 3 px', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(event('lunch'))
      await gesture.move(0, 3)
      expect(placeholder()).toBe(null)
      expect(event('lunch')).not.toHaveAttribute('data-moving')
      await gesture.release()

      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)(
      'moves the Placeholder by a slot and commits once at pointerup, with drag',
      async () => {
        const onEventChange = vi.fn()
        await render(<Week rootProps={{ onEventChange }} />)

        const gesture = await press(event('lunch'))
        await gesture.move(0, 20)
        expect(placeholderSlot()).toBe(`slot-${TUE('12:30')}`)
        expect(event('lunch')).toHaveAttribute('data-moving')
        expect(root()).toHaveAttribute('data-moving')
        expect(capture.setPointerCapture).toHaveBeenCalled()
        expect(onEventChange).not.toHaveBeenCalled()
        await gesture.release()

        expect(values(onEventChange)).toEqual([
          {
            id: 'lunch',
            kind: 'move',
            start: TUE('12:30'),
            end: TUE('13:30'),
            previous: { start: LUNCH.start, end: LUNCH.end },
          },
        ])
        expect(reasons(onEventChange)).toEqual(['drag'])
        expect(placeholder()).toBe(null)
        expect(event('lunch')).not.toHaveAttribute('data-moving')
      },
    )

    it.skipIf(isJSDOM)('snaps a drag to snapDuration', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      await dragBy(event('lunch'), 0, 12)

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ start: TUE('12:15'), end: TUE('13:15') }),
      ])
    })

    it.skipIf(isJSDOM)('moves to another day column', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      await dragBy(event('lunch'), 100, 0)

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ start: WED('12:00'), end: WED('13:00') }),
      ])
    })

    it.skipIf(isJSDOM)('moves an Event by its MoveHandle', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      await dragBy(moveHandle('lunch'), 0, 20)

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ kind: 'move', start: TUE('12:30'), end: TUE('13:30') }),
      ])
    })

    it.skipIf(isJSDOM)('ignores a second pointer during a gesture', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(event('lunch'))
      await gesture.move(0, 20)
      const second = await press(event('design'), SECOND)
      await second.move(0, 40)
      await second.release()
      expect(onEventChange).not.toHaveBeenCalled()
      expect(placeholderSlot()).toBe(`slot-${TUE('12:30')}`)
      await gesture.release()

      expect(values(onEventChange)).toEqual([expect.objectContaining({ id: 'lunch' })])
    })

    it.skipIf(isJSDOM)('ignores a secondary button', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(event('lunch'), { ...MOUSE, button: 2 })
      await gesture.move(0, 20)
      expect(placeholder()).toBe(null)
      await gesture.release()

      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('restores on pointercancel', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(event('lunch'))
      await gesture.move(0, 20)
      expect(placeholder()).not.toBe(null)
      await gesture.cancel()

      expect(placeholder()).toBe(null)
      expect(event('lunch')).not.toHaveAttribute('data-moving')
      await gesture.release()
      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)(
      'restores on Escape during a gesture, prevented, and calls nothing',
      async () => {
        const onEventChange = vi.fn()
        await render(<Week rootProps={{ onEventChange }} />)

        const gesture = await press(event('lunch'))
        await gesture.move(0, 20)
        const notPrevented = await keyDown('Escape', {}, event('lunch'))

        expect(notPrevented).toBe(false)
        expect(placeholder()).toBe(null)
        await gesture.move(0, 40)
        await gesture.release()
        expect(onEventChange).not.toHaveBeenCalled()
      },
    )

    it.skipIf(isJSDOM)('starts nothing on a press on a link inside an Event', async () => {
      const onEventChange = vi.fn()
      await render(
        <Week
          rootProps={{ onEventChange }}
          eventContent={(entry: SchedulerEvent) =>
            entry.id === 'lunch' ? (
              <a href="#lunch" data-testid="link" style={{ display: 'block', height: '30px' }}>
                Lunch
              </a>
            ) : (
              entry.title
            )
          }
        />,
      )

      const gesture = await press(screen.getByTestId('link'))
      await gesture.move(0, 40)
      expect(placeholder()).toBe(null)
      await gesture.release()

      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('changes only the end with a drag of the end ResizeHandle', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(resizeEnd('lunch'))
      await gesture.move(0, 20)
      expect(event('lunch')).toHaveAttribute('data-resizing')
      expect(placeholder()).toHaveAttribute('data-kind', 'resize')
      await gesture.release()

      expect(values(onEventChange)).toEqual([
        {
          id: 'lunch',
          kind: 'resize-end',
          start: LUNCH.start,
          end: TUE('13:30'),
          previous: { start: LUNCH.start, end: LUNCH.end },
        },
      ])
      expect(reasons(onEventChange)).toEqual(['drag'])
    })

    it.skipIf(isJSDOM)('changes only the start with a drag of the start ResizeHandle', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      await dragBy(resizeStart('lunch'), 0, -20)

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ kind: 'resize-start', start: TUE('11:30'), end: LUNCH.end }),
      ])
    })

    it.skipIf(isJSDOM)('maps the pointer through a scaled ancestor', async () => {
      const onEventChange = vi.fn()
      await render(
        <div style={{ transform: 'scale(2)', transformOrigin: '0 0' }}>
          <Week rootProps={{ onEventChange }} />
        </div>,
      )

      // 40 px on screen is one 20 px slot under scale(2): 30 minutes, not 60.
      await dragBy(event('lunch'), 0, 40)

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ start: TUE('12:30'), end: TUE('13:30') }),
      ])
    })

    it.skipIf(isJSDOM)(
      'scrolls the Grid near its bottom edge and keeps the Placeholder under the pointer',
      async () => {
        await render(<Week scroll rootProps={{ scrollToTime: '08:00' }} />)
        await settle()
        const startTop = grid().scrollTop

        const gesture = await press(event('design'))
        const bottom = grid().getBoundingClientRect().bottom - 4
        await gesture.move(0, bottom - centreOf(event('design')).clientY)
        const first = placeholderSlot()
        await until(() => grid().scrollTop > startTop + 30)
        await gesture.move(0, bottom - centreOf(event('design')).clientY + 1)

        expect(grid().scrollTop).toBeGreaterThan(startTop + 30)
        expect(placeholder()).not.toBe(null)
        expect(placeholderSlot()).not.toBe(first)
        await gesture.cancel()
      },
    )

    it.skipIf(isJSDOM)('prevents text selection during a gesture only', async () => {
      await render(<Week />)
      expect(selectStart()).toBe(true)

      const gesture = await press(event('lunch'))
      await gesture.move(0, 20)
      expect(selectStart()).toBe(false)
      await gesture.release()

      expect(selectStart()).toBe(true)
    })

    it.skipIf(isJSDOM)('refuses a drop on an unavailable slot and announces it', async () => {
      const onEventChange = vi.fn()
      await render(<Unavailable rootProps={{ onEventChange }} />)

      const gesture = await press(event('focus'))
      await gesture.move(0, 40)
      expect(placeholder()).toHaveAttribute('data-invalid')
      await gesture.release()

      expect(onEventChange).not.toHaveBeenCalled()
      expect(status()).toBe('That time is unavailable')
    })

    it.skipIf(isJSDOM)('does not call onAction for a press that became a drag', async () => {
      const onAction = vi.fn()
      await render(<Week onAction={onAction} />)

      await dragBy(event('lunch'), 0, 20)
      fireEvent.click(event('lunch'))

      expect(onAction).not.toHaveBeenCalled()
    })

    it.each(['disabled', 'readOnly'])('cancels a drag when %s becomes true', async (flag) => {
      const onEventChange = vi.fn()
      const { setProps } = await render(<Week rootProps={{ onEventChange }} />)
      const slot = grid().querySelector<HTMLElement>(`[start="${TUE('12:00')}"]`)
      const lunch = slot?.querySelector<HTMLElement>('hamur-scheduler-event') ?? event('lunch')
      if (slot) Object.assign(slot.style, { display: 'block', height: '20px' })
      const gesture = await press(lunch)
      await gesture.move(0, 20)
      expect(placeholder() ?? grid().querySelector('hamur-scheduler-placeholder')).not.toBe(null)
      await setProps({ rootProps: { onEventChange, [flag]: true } })
      await gesture.release()
      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('moves nothing when read-only', async () => {
      const onEventChange = vi.fn()
      await render(<ReadOnly rootProps={{ onEventChange }} />)

      const gesture = await press(event('lunch'))
      await gesture.move(0, 20)
      expect(placeholder()).toBe(null)
      await gesture.release()

      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('moves no focus with a pointer drag', async () => {
      await render(<Week />)
      await focus(before())

      await dragBy(event('lunch'), 0, 20)

      expect(before()).toHaveFocus()
    })
  })

  describe('click-to-place', () => {
    it('keeps the placing pointer when another pointer releases', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)
      await pickUp(screen.getByRole('button', { name: `Move event ${eventName(LUNCH)}` }))
      const target = screen.getByRole('gridcell', { name: slotName('2026-11-12T10:00') })
      await fireEvent.pointerDown(target, { pointerId: 7, button: 0 })
      await fireEvent.pointerUp(target, { pointerId: 8 })
      expect(onEventChange).not.toHaveBeenCalled()
      await fireEvent.pointerUp(target, { pointerId: 7 })
      expect(reasons(onEventChange)).toEqual(['pointer'])
    })

    it.skipIf(isJSDOM)('drops a grabbed event on a clicked Slot, with pointer', async () => {
      const onEventChange = vi.fn()
      const { user } = await render(<Week rootProps={{ onEventChange }} />)

      await user.click(moveHandle('lunch'))
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'true')
      fireEvent.pointerMove(slot('2026-11-12T10:00'), {
        pointerType: 'mouse',
        ...centreOf(slot('2026-11-12T10:00')),
      })
      await settle()
      expect(placeholderSlot()).toBe('slot-2026-11-12T10:00')
      await user.click(slot('2026-11-12T10:00'))

      expect(values(onEventChange)).toEqual([
        {
          id: 'lunch',
          kind: 'move',
          start: '2026-11-12T10:00',
          end: '2026-11-12T11:00',
          previous: { start: LUNCH.start, end: LUNCH.end },
        },
      ])
      expect(reasons(onEventChange)).toEqual(['pointer'])
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'false')
    })

    it.skipIf(isJSDOM)('cancels on a second click on the handle', async () => {
      const onEventChange = vi.fn()
      const { user } = await render(<Week rootProps={{ onEventChange }} />)

      await user.click(moveHandle('lunch'))
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'true')
      await user.click(moveHandle('lunch'))

      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'false')
      expect(placeholder()).toBe(null)
      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('cancels on a click outside the Grid', async () => {
      const onEventChange = vi.fn()
      const { user } = await render(<Week rootProps={{ onEventChange }} />)

      await user.click(moveHandle('lunch'))
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'true')
      await user.click(after())

      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'false')
      expect(onEventChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('gives focus back to the handle after a click-to-place drop', async () => {
      const { user } = await render(<Controlled />)

      await user.click(moveHandle('lunch'))
      await user.click(slot('2026-11-12T10:00'))

      await waitFor(() => {
        expect(moveHandle('lunch').parentElement).toBe(slot('2026-11-12T10:00'))
      })
      await waitFor(() => {
        expect(moveHandle('lunch')).toHaveFocus()
      })
    })
  })

  describe('touch', () => {
    let capture: ReturnType<typeof stubPointerCapture>

    beforeEach(() => {
      capture = stubPointerCapture()
    })

    afterEach(() => {
      capture.restore()
    })

    it.skipIf(isJSDOM)(
      'moves nothing before the 250 ms hold and gives the gesture to scrolling when moved first',
      async () => {
        const onEventChange = vi.fn()
        await render(<Week rootProps={{ onEventChange }} />)

        const gesture = await press(event('lunch'), TOUCH)
        await realWait(100)
        await gesture.move(0, 20)
        expect(event('lunch')).not.toHaveAttribute('data-moving')
        expect(touchMove(event('lunch'))).toBe(true)
        await realWait(300)
        await gesture.move(0, 40)
        expect(placeholder()).toBe(null)
        await gesture.release()

        expect(onEventChange).not.toHaveBeenCalled()
      },
    )

    it.skipIf(isJSDOM)('drags after the hold and stops the page from scrolling', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(event('lunch'), TOUCH)
      await realWait(300)
      await gesture.move(0, 20)
      expect(event('lunch')).toHaveAttribute('data-moving')
      expect(touchMove(event('lunch'))).toBe(false)
      await gesture.release()

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ start: TUE('12:30'), end: TUE('13:30') }),
      ])
      expect(reasons(onEventChange)).toEqual(['drag'])
    })

    it.skipIf(isJSDOM)('takes longPressDelay as the hold', async () => {
      await render(<Week rootProps={{ longPressDelay: 600 }} />)

      const gesture = await press(event('lunch'), TOUCH)
      await realWait(300)
      // Within the 8 px of the hold, past the 4 px of a drag: a drag at 250 ms, not yet at 600.
      await gesture.move(0, 6)
      expect(event('lunch')).not.toHaveAttribute('data-moving')
      await gesture.cancel()
    })

    it.skipIf(isJSDOM)(
      'does not call onAction after a long press, and does after a tap',
      async () => {
        const onAction = vi.fn()
        await render(<Week onAction={onAction} />)

        const hold = await press(event('lunch'), TOUCH)
        await realWait(300)
        await hold.release()
        fireEvent.click(event('lunch'))
        expect(onAction).not.toHaveBeenCalled()

        const tap = await press(event('lunch'), TOUCH)
        await realWait(30)
        await tap.release()
        fireEvent.click(event('lunch'))
        expect(onAction).toHaveBeenCalled()
      },
    )

    it.skipIf(isJSDOM)('drags a handle at once', async () => {
      const onEventChange = vi.fn()
      await render(<Week rootProps={{ onEventChange }} />)

      const gesture = await press(resizeEnd('lunch'), TOUCH)
      await gesture.move(0, 20)
      expect(event('lunch')).toHaveAttribute('data-resizing')
      await gesture.release()

      expect(values(onEventChange)).toEqual([
        expect.objectContaining({ kind: 'resize-end', end: TUE('13:30') }),
      ])
    })

    it.skipIf(isJSDOM)('selects a range with a held touch on a Slot', async () => {
      const onValueChange = vi.fn()
      await render(<Week rootProps={{ onValueChange }} />)

      const gesture = await press(slot(WED('10:00')), TOUCH)
      await realWait(300)
      await gesture.moveTo(slot(WED('11:00')))
      await gesture.release()

      expect(values(onValueChange)).toEqual([{ start: WED('10:00'), end: WED('11:30') }])
      expect(reasons(onValueChange)).toEqual(['drag'])
    })
  })

  describe('status', () => {
    it('announces a committed selection', async () => {
      await render(<Week rootProps={{ labels: { selected: '{start}|{end}|{date}' } }} />)
      await focus(slot(WED('10:00')))

      await pressKey('Enter')

      expect(status().startsWith(`${timeText('10:00')}|${timeText('11:00')}|`)).toBe(true)
      expect(status()).toContain('November 11')
    })

    it('announces the default pick-up text with the keys', async () => {
      await render(<Week />)

      await pickUp(moveHandle('standup'))

      expect(status().startsWith('Standup picked up, ')).toBe(true)
      expect(status()).toContain(`${timeText('09:30')} to ${timeText('10:00')}`)
      expect(status().endsWith('. Arrow keys move, Enter drops, Escape cancels.')).toBe(true)
    })

    it('fills the placeholders of movePickedUp and resizePickedUp', async () => {
      await render(
        <Week
          rootProps={{
            labels: {
              movePickedUp: 'move {title}|{start}|{end}',
              resizePickedUp: 'size {title}|{start}|{end}',
            },
          }}
        />,
      )

      await pickUp(moveHandle('standup'))
      expect(status()).toBe(`move Standup|${timeText('09:30')}|${timeText('10:00')}`)
      await pressKey('Escape')

      await pickUp(resizeEnd('lunch'))
      expect(status()).toBe(`size Lunch|${timeText('12:00')}|${timeText('13:00')}`)
    })

    it('debounces the steps by 300 ms', async () => {
      await render(<Week rootProps={{ labels: { step: '{start}|{end}', movePickedUp: 'up' } }} />)
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowDown')
      await pressKey('ArrowDown')
      await pressKey('ArrowDown')
      expect(status()).toBe('up')
      await realWait(150)
      expect(status()).toBe('up')

      await realWait(250)
      expect(status()).toBe(`${timeText('10:15')}|${timeText('10:45')}`)
    })

    it('announces a drop with the old and new start', async () => {
      await render(<Week rootProps={{ labels: { moved: '{title}|{oldStart}|{start}' } }} />)
      await pickUp(moveHandle('standup'))

      await pressKey('ArrowDown', { shiftKey: true })
      await pressKey('Enter')
      await realWait(350)

      const [title, oldStart, start] = status().replace(/⁠$/, '').split('|')
      expect(title).toBe('Standup')
      expect(oldStart).toContain(timeText('09:30'))
      expect(start).toContain(timeText('10:30'))
    })

    it('announces a resize of the end and of the start', async () => {
      await render(
        <Week
          rootProps={{ labels: { resizedEnd: '{title}|{end}', resizedStart: '{title}|{start}' } }}
        />,
      )

      await pickUp(resizeEnd('standup'))
      await pressKey('ArrowDown')
      await pressKey('Enter')
      await realWait(350)
      expect(status().startsWith('Standup|')).toBe(true)
      expect(status()).toContain(timeText('10:15'))

      await pickUp(resizeStart('lunch'))
      await pressKey('ArrowUp')
      await pressKey('Enter')
      await realWait(350)
      expect(status().startsWith('Lunch|')).toBe(true)
      expect(status()).toContain(timeText('11:45'))
    })

    it('announces “Resize canceled” for a canceled resize', async () => {
      await render(<Week />)
      await pickUp(resizeEnd('standup'))

      await pressKey('Escape')

      expect(status()).toBe('Resize canceled')
    })

    it('marks a text announced twice in a row', async () => {
      await render(<Week rootProps={{ labels: { movePickedUp: 'same', moveCanceled: 'same' } }} />)

      await pickUp(moveHandle('standup'))
      expect(status()).toBe('same')
      await pressKey('Escape')

      expect(status()).toBe('same\u2060')
    })

    it('turns a message off with an empty label', async () => {
      await render(<Week rootProps={{ labels: { movePickedUp: '' } }} />)

      await pickUp(moveHandle('standup'))

      expect(moveHandle('standup')).toHaveAttribute('aria-pressed', 'true')
      expect(status()).toBe('')
    })

    it('says nothing for a range change', async () => {
      const { user } = await render(<Week />)

      await user.click(nextButton())
      await realWait(350)

      expect(heading().textContent).toBe(rangeText('2026-11-15', '2026-11-21'))
      expect(status()).toBe('')
    })

    it.skipIf(isJSDOM)('announces the drop of a pointer gesture, not its steps', async () => {
      const capture = stubPointerCapture()
      try {
        await render(<Week rootProps={{ labels: { moved: 'moved {title}', step: 'step' } }} />)

        const gesture = await press(event('lunch'))
        await gesture.move(0, 20)
        await gesture.move(0, 40)
        await realWait(350)
        expect(status()).toBe('')
        await gesture.release()
        await realWait(350)

        expect(status()).toBe('moved Lunch')
      } finally {
        capture.restore()
      }
    })
  })

  describe('now', () => {
    it('places the NowIndicator at the fraction of the window now is at', async () => {
      await render(<Week />)

      // 09:10 is 70 of the window's 360 minutes.
      expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(70 / 360, 3)
    })

    it.each([
      { name: 'today is outside the range', rootProps: { defaultDate: '2026-11-17' } },
      { name: 'now is outside the window', rootProps: { now: TUE('15:00') } },
    ])('renders no NowIndicator when $name', async ({ rootProps }) => {
      await render(<Week rootProps={rootProps} />)

      expect(nowIndicator()).toBe(null)
    })

    it('sets data-past on the events that ended before now', async () => {
      await render(<Week />)

      expect(event('gym')).toHaveAttribute('data-past')
      expect(event('design')).not.toHaveAttribute('data-past')
      expect(event('lunch')).not.toHaveAttribute('data-past')
    })

    it('moves the NowIndicator at the minute boundary', async () => {
      vi.useFakeTimers({
        toFake: ['Date', 'setTimeout', 'clearTimeout'],
        now: Date.UTC(2026, 10, 10, 9, 10, 30),
      })
      await render(<Day rootProps={{ now: undefined, today: undefined, timeZone: 'UTC' }} />)
      await tick(0)
      expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(10 / 60, 3)

      await tick(29_000)
      expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(10 / 60, 3)
      await tick(1_000)

      expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(11 / 60, 3)
    })

    it('refreshes now on a hidden page only when it is shown again', async () => {
      vi.useFakeTimers({
        toFake: ['Date', 'setTimeout', 'clearTimeout'],
        now: Date.UTC(2026, 10, 10, 9, 10, 30),
      })
      try {
        await render(<Day rootProps={{ now: undefined, today: undefined, timeZone: 'UTC' }} />)
        await tick(0)
        await setPageHidden(true)

        await tick(120_000)
        expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(10 / 60, 3)
        await setPageHidden(false)
        await tick(0)

        expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(12 / 60, 3)
      } finally {
        await setPageHidden(null)
      }
    })

    it('keeps a now prop over the clock', async () => {
      vi.useFakeTimers({
        toFake: ['Date', 'setTimeout', 'clearTimeout'],
        now: Date.UTC(2026, 10, 10, 9, 40, 0),
      })
      await render(<Day rootProps={{ timeZone: 'UTC' }} />)
      await tick(120_000)

      expect(cssNumber(nowIndicator()!, '--scheduler-now-offset')).toBeCloseTo(10 / 60, 3)
    })

    it.skipIf(isJSDOM)('scrolls the Grid to scrollToTime on mount', async () => {
      await render(<Week scroll rootProps={{ scrollToTime: '12:00' }} />)
      await settle()
      const box = grid().getBoundingClientRect()
      const visible = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect()
        return rect.top >= box.top - 0.5 && rect.bottom <= box.bottom + 0.5
      }

      expect(grid().scrollTop).toBeGreaterThan(0)
      expect(visible(slot(TUE('12:00')))).toBe(true)
      expect(visible(slot(TUE('08:00')))).toBe(false)
    })

    it.skipIf(isJSDOM)('scrolls the Grid to the current hour without scrollToTime', async () => {
      await render(<Week scroll rootProps={{ now: TUE('11:20') }} />)
      await settle()
      const box = grid().getBoundingClientRect()
      const rect = slot(TUE('11:00')).getBoundingClientRect()

      expect(grid().scrollTop).toBeGreaterThan(0)
      expect(rect.top).toBeGreaterThanOrEqual(box.top - 0.5)
      expect(rect.bottom).toBeLessThanOrEqual(box.bottom + 0.5)
    })

    it.skipIf(isJSDOM)('scrolls with actionsRef.scrollToTime', async () => {
      const actionsRef: ActionsRef = { current: null }
      await render(<Week scroll rootProps={{ actionsRef, scrollToTime: '08:00' }} />)
      await settle()
      const startTop = grid().scrollTop

      await act(() => actionsRef.current!.scrollToTime('13:00'))
      await settle()

      expect(grid().scrollTop).toBeGreaterThan(startTop)
    })
  })

  describe('read-only and disabled', () => {
    it('marks a read-only Root: aria-readonly on the Grid, data-read-only, disabled handles', async () => {
      await render(<ReadOnly />)

      expect(grid()).toHaveAttribute('aria-readonly', 'true')
      expect(root()).toHaveAttribute('data-read-only')
      expect(moveHandle('lunch')).toHaveAttribute('data-disabled')
      expect(resizeEnd('lunch')).toHaveAttribute('data-disabled')
      expect(event('lunch')).not.toHaveAttribute('aria-disabled')
    })

    it('keeps navigation, focus, onAction and the Heading when read-only, and picks nothing up', async () => {
      const onDateChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(<ReadOnly rootProps={{ onDateChange }} onAction={onAction} />)

      await user.click(nextButton())
      expect(reasons(onDateChange)).toEqual(['next-press'])
      expect(heading().textContent).toBe(rangeText('2026-11-15', '2026-11-21'))
      await user.click(prevButton())

      await focus(event('lunch'))
      await pressKey('Enter')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][1].reason).toBe('keyboard')

      await pressKey('Enter', {}, moveHandle('lunch'))
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'false')
      expect(placeholder()).toBe(null)
    })

    it('marks a disabled Root: aria-disabled on the Root and the Grid, data-disabled', async () => {
      await render(<Disabled />)

      expect(root()).toHaveAttribute('aria-disabled', 'true')
      expect(grid()).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-disabled')
    })

    it('keeps the disabled buttons focusable and changes nothing on their press', async () => {
      const onDateChange = vi.fn()
      const { user } = await render(<Disabled rootProps={{ onDateChange }} />)

      for (const button of [prevButton(), todayButton(), nextButton()]) {
        expect(button).toHaveAttribute('aria-disabled', 'true')
        expect(button).not.toHaveAttribute('disabled')
      }
      await focus(nextButton())
      expect(nextButton()).toHaveFocus()
      await user.click(nextButton())

      expect(onDateChange).not.toHaveBeenCalled()
      expect(headerDays()).toEqual(WEEK_DAYS)
    })

    it('still moves focus in a disabled Grid and selects, moves and activates nothing', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      await render(<Disabled rootProps={{ onValueChange }} onAction={onAction} />)
      await focus(slot(TUE('09:00')))

      await pressKey('ArrowRight')
      expect(slot(WED('09:00'))).toHaveFocus()
      await pressKey('Enter')
      expect(onValueChange).not.toHaveBeenCalled()

      await focus(event('lunch'))
      await pressKey('Enter')
      expect(onAction).not.toHaveBeenCalled()

      await pressKey('Enter', {}, moveHandle('lunch'))
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'false')
      expect(moveHandle('lunch')).toHaveAttribute('data-disabled')
    })

    it('calls onAction for Enter and Space on an Event, with keyboard', async () => {
      const onAction = vi.fn()
      await render(<Week onAction={onAction} />)
      await focus(event('lunch'))

      await pressKey('Enter')
      await pressKey(' ')

      expect(onAction).toHaveBeenCalledTimes(2)
      expect(onAction.mock.calls.map((call) => call[0].id)).toEqual(['lunch', 'lunch'])
      expect(onAction.mock.calls.map((call) => call[1].reason)).toEqual(['keyboard', 'keyboard'])
    })

    it('keeps onAction and refuses moves for an event with readOnly', async () => {
      const onAction = vi.fn()
      await render(<Week events={[{ ...LUNCH, readOnly: true }]} onAction={onAction} />)

      await focus(event('lunch'))
      await pressKey('Enter')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(event('lunch')).not.toHaveAttribute('aria-disabled')
      expect(moveHandle('lunch')).toHaveAttribute('data-disabled')

      await pressKey('Enter', {}, moveHandle('lunch'))
      expect(moveHandle('lunch')).toHaveAttribute('aria-pressed', 'false')
    })

    it.each([
      { name: 'the event’s disabled', events: [{ ...LUNCH, disabled: true }], eventProps: {} },
      { name: 'the Event’s disabled prop', events: [LUNCH], eventProps: { disabled: true } },
    ])(
      'marks a disabled Event aria-disabled and focusable, without onAction or moves, by $name',
      async ({ events, eventProps }) => {
        const onAction = vi.fn()
        await render(<Week events={events} eventProps={eventProps} onAction={onAction} />)

        expect(event('lunch')).toHaveAttribute('aria-disabled', 'true')
        expect(event('lunch')).toHaveAttribute('tabindex')
        await focus(event('lunch'))
        expect(event('lunch')).toHaveFocus()
        await pressKey('Enter')
        expect(onAction).not.toHaveBeenCalled()
        expect(moveHandle('lunch')).toHaveAttribute('data-disabled')
      },
    )
  })

  describe('warnings', () => {
    it.each([
      {
        name: 'an event whose end is before its start',
        props: { events: [{ ...LUNCH, end: TUE('11:00') }] },
        message: /Base UI:.*\bend\b/,
      },
      {
        name: 'two events with one id',
        props: { events: [LUNCH, { ...SYNC, id: 'lunch' }] },
        message: /Base UI:.*\bid\b/,
      },
      {
        name: 'a snapDuration above slotDuration',
        props: { rootProps: { snapDuration: 45 } },
        message: /Base UI:.*snapDuration/,
      },
      {
        name: 'a slotDuration that does not divide 60',
        props: { rootProps: { slotDuration: 25, snapDuration: 5, maxTime: '14:15' } },
        message: /Base UI:.*slotDuration/,
      },
      {
        name: 'a slotDuration that does not divide the window',
        props: { rootProps: { slotDuration: 60, maxTime: '13:30' } },
        message: /Base UI:.*slotDuration/,
      },
      {
        name: 'a Grid with no name',
        props: { noHeading: true },
        message: /Base UI:.*aria-label/,
      },
    ])('warns once for $name', async ({ props, message }) => {
      let rerender: (() => Promise<void>) | undefined
      await expect(async () => {
        const result = await render(<Week {...props} />)
        rerender = () => result.setProps({})
        await settle()
      }).toWarnDev(message)

      await expect(async () => {
        await rerender!()
        await settle()
      }).not.toWarnDev()
    })

    it('does not warn for Week', async () => {
      await expect(async () => {
        await render(<Week />)
        await settle()
      }).not.toWarnDev()
    })

    it('does not warn for a Grid named by aria-label without a Heading', async () => {
      await expect(async () => {
        await render(<NoHeading gridProps={{ 'aria-label': 'Team calendar' }} />)
        await settle()
      }).not.toWarnDev()
    })
  })

  describe('server rendering and hydration', () => {
    it('renders the whole Grid on the server and hydrates without a warning', async () => {
      const { container, hydrate } = await renderToString(<Week />)
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

      expect(server('heading').textContent).toBe(rangeText('2026-11-08', '2026-11-14'))
      expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(91)
      expect(server(`header-${TODAY}`)).toHaveAttribute('data-today')
      expect(server('now')).not.toBe(null)
      expect(server('event-standup')).toHaveAttribute('aria-label', eventName(STANDUP))
      expect(server('root').lastElementChild).toHaveAttribute('role', 'status')

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(gridcells()).toHaveLength(91)
      expect(tabStops()).toEqual([`slot-${TUE('09:00')}`])
    })

    it('renders today and now only after mount when they are not given', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 10, 10, 9, 10, 0) })
      const { container, hydrate } = await renderToString(<Server />)

      expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(91)
      expect(container.querySelector('[data-today]')).toBe(null)
      expect(container.querySelector('[aria-current]')).toBe(null)
      expect(container.querySelector('[data-testid="now"]')).toBe(null)
      expect(container.querySelector('[data-past]')).toBe(null)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      await waitFor(() => {
        expect(header(TODAY)).toHaveAttribute('data-today')
      })
      expect(nowIndicator()).not.toBe(null)
      expect(event('gym')).toHaveAttribute('data-past')
    })

    it('renders the Heading and the Grid empty without date, defaultDate or today, then fills them in', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 10, 10, 9, 10, 0) })
      const { container, hydrate } = await renderToString(
        <Server rootProps={{ defaultDate: undefined }} />,
      )

      expect(container.querySelector('[data-testid="heading"]')!.textContent).toBe('')
      expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(0)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      await waitFor(() => {
        expect(heading().textContent).toBe(rangeText('2026-11-08', '2026-11-14'))
      })
      expect(gridcells()).toHaveLength(91)
    })
  })

  describe('size', () => {
    it.skipIf(isJSDOM)('renders 672 slots and answers an arrow key within one frame', async () => {
      await render(<Big />)
      expect(gridcells()).toHaveLength(672 + 7)
      await focus(slot(TUE('09:00')))

      await pressKey('ArrowDown')
      await act(async () => {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve())
        })
      })

      expect(slot(TUE('09:15'))).toHaveFocus()
    })
  })
})
