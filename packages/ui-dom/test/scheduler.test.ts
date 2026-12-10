// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { DEFAULT_SCHEDULER_LABELS, resolveSchedulerModel } from '@hamur/ui-core'
import type { DateString, SchedulerEvent, SchedulerModelInput } from '@hamur/ui-core'
import { SchedulerController } from '../src/scheduler'
import type { SchedulerControllerParams } from '../src/scheduler'

/**
 * Scheduler without a framework: the test registers plain elements as the Grid and its Slots,
 * hands the Grid's events to the controller's `handle*` methods, and reads the requests the
 * controller makes through its params.
 */

const STANDUP: SchedulerEvent = {
  id: 'standup',
  title: 'Standup',
  start: '2026-11-10T09:30',
  end: '2026-11-10T10:00',
}

function setup(input: Partial<SchedulerModelInput> = {}) {
  const model = resolveSchedulerModel({
    view: 'day',
    date: '2026-11-10' as DateString,
    events: [STANDUP],
    value: null,
    slotDuration: 30,
    snapDuration: 15,
    largeStep: 60,
    defaultEventDuration: 60,
    minTime: '09:00',
    maxTime: '11:00',
    agendaDays: 7,
    fixedWeeks: false,
    locale: 'en-US',
    rtl: false,
    today: '2026-11-10' as DateString,
    now: '2026-11-10T09:10',
    readOnly: false,
    disabled: false,
    labels: DEFAULT_SCHEDULER_LABELS,
    ...input,
  })
  const params: SchedulerControllerParams = {
    model,
    todayProp: true,
    nowProp: true,
    timeZone: undefined,
    scrollToTime: undefined,
    longPressDelay: 250,
    setDate: vi.fn(),
    setView: vi.fn(),
    setValue: vi.fn(),
    onEventChange: vi.fn(),
  }
  const controller = new SchedulerController(() => params)
  const root = document.createElement('div')
  const grid = document.createElement('div')
  grid.setAttribute('aria-label', 'Calendar')
  root.append(grid)
  document.body.append(root)
  controller.registerGrid(grid)
  const slots = new Map<string, HTMLElement>()
  for (const row of ['09:00', '09:30', '10:00', '10:30']) {
    const slot = document.createElement('div')
    const start = `2026-11-10T${row}`
    slot.tabIndex = -1
    grid.append(slot)
    controller.registerSlot(start, slot)
    slots.set(start, slot)
  }
  grid.addEventListener('keydown', (event) => controller.handleKeyDown(event))
  grid.addEventListener('focusin', (event) => controller.handleFocusIn(event))
  grid.addEventListener('focusout', (event) => controller.handleFocusOut(event))
  controller.mount(root)
  return { controller, params, slots, root }
}

let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  resetWarnings()
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warnSpy.mockRestore()
  document.body.innerHTML = ''
})

describe('SchedulerController', () => {
  it('asks for the next and the previous day with the buttons’ reasons', () => {
    const { controller, params } = setup()

    controller.navigate(1, undefined)
    controller.navigate(-1, undefined)
    controller.goToToday(undefined)

    const calls = vi.mocked(params.setDate).mock.calls
    expect(calls.map(([date, details]) => [date, details.reason])).toEqual([
      ['2026-11-11', 'next-press'],
      ['2026-11-09', 'previous-press'],
      ['2026-11-10', 'today-press'],
    ])
    controller.dispose()
  })

  it('refuses the buttons while disabled and keeps the actions', () => {
    const { controller, params } = setup({ disabled: true })

    controller.navigate(1, undefined)
    controller.actions.next()

    const calls = vi.mocked(params.setDate).mock.calls
    expect(calls.map(([, details]) => details.reason)).toEqual(['imperative-action'])
    controller.dispose()
  })

  it('moves focus between slots with the arrow keys', () => {
    const { controller, slots } = setup()
    slots.get('2026-11-10T09:00')!.focus()

    slots
      .get('2026-11-10T09:00')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))

    expect(document.activeElement).toBe(slots.get('2026-11-10T09:30'))
    controller.dispose()
  })

  it('requests a move through actionsRef and leaves the events untouched', () => {
    const { controller, params } = setup()

    controller.actions.moveEvent('standup', '2026-11-10T10:00', '2026-11-10T10:30')

    const [change, details] = vi.mocked(params.onEventChange).mock.calls[0]
    expect(change).toEqual(
      expect.objectContaining({
        id: 'standup',
        start: '2026-11-10T10:00',
        end: '2026-11-10T10:30',
        previous: { start: STANDUP.start, end: STANDUP.end },
      }),
    )
    expect(details.reason).toBe('imperative-action')
    expect(params.model.events[0]).toBe(STANDUP)
    controller.dispose()
  })

  it('warns once per Root for duplicate ids', () => {
    const { controller } = setup({ events: [STANDUP, { ...STANDUP }] })

    controller.sync()
    controller.sync()

    const messages = warnSpy.mock.calls.map((call) => String(call[0]))
    expect(messages.filter((message) => /Base UI:.*\bid\b/.test(message))).toHaveLength(1)
    controller.dispose()
  })
})
