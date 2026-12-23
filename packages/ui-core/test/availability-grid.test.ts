import { describe, expect, it } from 'vitest'
import {
  addAvailabilityRanges,
  getAvailabilityActiveCell,
  getAvailabilityBand,
  getAvailabilityCellAttributes,
  getAvailabilityFormValue,
  getAvailabilityGridWarnings,
  getAvailabilityKeyTarget,
  getAvailabilityLegend,
  getAvailabilityPaint,
  getAvailabilityPaintStatus,
  getAvailabilityRectangle,
  getAvailabilityRectangleSelection,
  getAvailabilitySlot,
  getAvailabilitySlotDescription,
  getAvailabilitySlotLabel,
  getAvailabilitySlotState,
  isSameAvailability,
  normalizeAvailabilityRanges,
  paintAvailability,
  removeAvailabilityRanges,
  resolveAvailabilityGridModel,
} from '../src/availability-grid'
import type { AvailabilityGridInput, AvailabilityRange } from '../src/availability-grid'

const range = (day: AvailabilityRange['day'], start: string, end: string): AvailabilityRange => ({
  day,
  start,
  end,
})
const model = (input: Partial<AvailabilityGridInput> = {}) =>
  resolveAvailabilityGridModel({
    value: [],
    locale: 'en-US',
    minTime: '09:00',
    maxTime: '12:00',
    slotDuration: 30,
    ...input,
  })
// Node's ICU puts a narrow no-break space before AM.
const plain = (text: string | undefined) => text?.replace(/\u202f/g, ' ')

describe('ranges', () => {
  it('sorts weekdays before dates and merges what touches or overlaps', () => {
    expect(
      normalizeAvailabilityRanges([
        range('2026-12-21', '09:00', '10:00'),
        range(2, '10:00', '11:00'),
        range(2, '09:00', '10:00'),
        range(2, '10:30', '12:00'),
        range(0, '13:00', '24:00'),
        range(2, '13:00', '14:00'),
      ]),
    ).toEqual([
      range(0, '13:00', '24:00'),
      range(2, '09:00', '12:00'),
      range(2, '13:00', '14:00'),
      range('2026-12-21', '09:00', '10:00'),
    ])
  })

  it('leaves out ranges that are not valid', () => {
    expect(
      normalizeAvailabilityRanges([
        range(1, '22:00', '02:00'),
        range(1, '09:00', '09:00'),
        range(7 as never, '09:00', '10:00'),
        range('2026-02-30', '09:00', '10:00'),
        range(1, 'nine', '10:00'),
        null as never,
      ]),
    ).toEqual([])
    expect(normalizeAvailabilityRanges(null)).toEqual([])
  })

  it('does not change the ranges it is given', () => {
    const value = [range(1, '10:00', '11:00'), range(1, '09:00', '10:00')]
    const copy = structuredClone(value)
    addAvailabilityRanges(value, [range(1, '11:00', '12:00')])
    removeAvailabilityRanges(value, [range(1, '09:00', '12:00')])
    expect(value).toEqual(copy)
  })

  it('cuts a range in two where the middle is removed', () => {
    expect(
      removeAvailabilityRanges(
        [range(1, '09:00', '12:00'), range(2, '09:00', '12:00')],
        [range(1, '10:00', '10:30')],
      ),
    ).toEqual([range(1, '09:00', '10:00'), range(1, '10:30', '12:00'), range(2, '09:00', '12:00')])
  })

  it('compares and submits by the minutes covered', () => {
    const split = [range(1, '10:00', '11:00'), range(1, '09:00', '10:00')]
    const whole = [range(1, '09:00', '11:00')]
    expect(isSameAvailability(split, whole)).toBe(true)
    expect(isSameAvailability(split, [range(1, '09:00', '11:30')])).toBe(false)
    expect(getAvailabilityFormValue(split)).toBe(JSON.stringify(whole))
    expect(getAvailabilityFormValue([])).toBe('')
  })
})

describe('layout', () => {
  it("starts the week on the locale's first day, or on firstDayOfWeek", () => {
    const days = (input: Partial<AvailabilityGridInput>) => model(input).days.map(({ day }) => day)
    expect(days({})).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(days({ locale: 'de-DE' })).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(days({ firstDayOfWeek: 6 })).toEqual([6, 0, 1, 2, 3, 4, 5])
    expect(days({ days: [3, '2026-12-21', 3, 9 as never] })).toEqual([3, '2026-12-21'])
  })

  it('names weekdays and dates in the locale', () => {
    const [weekday, date] = model({ days: [1, '2026-12-21'] }).days
    expect(weekday).toMatchObject({ short: 'Mon', long: 'Monday' })
    expect(date.short).toBe('Mon, Dec 21')
    expect(date.long).toContain('Monday, December 21')
    expect(model({ days: [1], locale: 'tr-TR' }).days[0].long).toBe('Pazartesi')
  })

  it('divides the time shown into slots, the last one ending at maxTime', () => {
    const { rows } = model({ minTime: '22:30', maxTime: '24:00', slotDuration: 40 })
    expect(rows.map(({ time, end }) => [time, end])).toEqual([
      ['22:30', '23:10'],
      ['23:10', '23:50'],
      ['23:50', '24:00'],
    ])
    expect(model().rows.map(({ hourStart }) => hourStart)).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
    ])
    expect(plain(model().rows[0].label)).toBe('9:00 AM')
  })

  it('keeps the layout object while the days and times are the same', () => {
    const first = model({ days: [1, 2] })
    const next = model({ days: [1, 2], value: [range(1, '09:00', '10:00')] })
    expect(next.layout).toBe(first.layout)
    expect(model({ days: [1, 3] }).layout).not.toBe(first.layout)
  })

  it('keeps the layout object of its model however many other layouts were made', () => {
    const first = model({ days: [1, 2] })
    for (let duration = 1; duration <= 40; duration += 1) model({ slotDuration: duration })
    const next = resolveAvailabilityGridModel({ ...first.input, value: [] }, first)
    expect(next.layout).toBe(first.layout)
  })

  it.each([
    {
      name: 'a range over midnight',
      input: { value: [range(1, '22:00', '02:00')] },
      text: '24:00',
    },
    { name: 'a repeated day', input: { days: [1, 1] as const }, text: 'days' },
    {
      name: 'a window that ends first',
      input: { minTime: '12:00', maxTime: '09:00' },
      text: 'whole day',
    },
    { name: 'a slot that does not divide', input: { slotDuration: 50 }, text: '50 minutes' },
    { name: 'one level', input: { levels: 1 }, text: 'at least 2' },
    {
      name: 'a level outside',
      input: { responses: [{ id: 'a', value: [] }], getLevel: () => 9 },
      text: 'counts 0, 1',
    },
  ])('warns about $name', ({ input, text }) => {
    const warnings = getAvailabilityGridWarnings(model(input))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain(text)
  })

  it('does not warn about the defaults', () => {
    expect(
      getAvailabilityGridWarnings(resolveAvailabilityGridModel({ value: [], locale: 'en-US' })),
    ).toEqual([])
  })
})

describe('slots', () => {
  it('tells full, partial and the ends of a block', () => {
    const grid = model({ value: [range(1, '09:30', '10:45')] })
    const states = grid.rows.map(({ index }) =>
      getAvailabilitySlotState(grid, { day: 1, row: index }),
    )
    expect(states.map(({ selected }) => selected)).toEqual([false, true, true, false, false, false])
    expect(states.map(({ partial }) => partial)).toEqual([false, false, false, true, false, false])
    expect(states.map(({ rangeStart }) => rangeStart).indexOf(true)).toBe(1)
    expect(states.map(({ rangeEnd }) => rangeEnd).indexOf(true)).toBe(2)
  })

  it('finds a slot by its day and time only when the grid shows it', () => {
    const grid = model({ days: [1, '2026-12-21'] })
    expect(getAvailabilitySlot(grid, '2026-12-21', '09:30')).toEqual({ day: 1, row: 1 })
    expect(getAvailabilitySlot(grid, 2, '09:30')).toBe(null)
    expect(getAvailabilitySlot(grid, 1, '09:15')).toBe(null)
  })

  it('starts the tab stop on the first selected slot, else on the first', () => {
    expect(model().initialSlot).toEqual({ day: 0, row: 0 })
    expect(model({ value: [range(3, '10:00', '11:00')] }).initialSlot).toEqual({ day: 3, row: 2 })
    expect(model({ days: [] }).initialSlot).toBe(null)
  })
})

describe('painting', () => {
  it('adds and removes the slots of a rectangle drawn from any corner', () => {
    const grid = model()
    const rectangle = getAvailabilityRectangle({ day: 2, row: 3 }, { day: 1, row: 1 })
    const added = paintAvailability(grid, [], rectangle, 'add')
    expect(added).toEqual([range(1, '09:30', '11:00'), range(2, '09:30', '11:00')])
    expect(
      paintAvailability(
        grid,
        added,
        getAvailabilityRectangle({ day: 1, row: 2 }, { day: 1, row: 2 }),
        'remove',
      ),
    ).toEqual([range(1, '09:30', '10:00'), range(1, '10:30', '11:00'), range(2, '09:30', '11:00')])
  })

  it('keeps what the grid does not show', () => {
    const grid = model({ days: [1] })
    const value = [
      range(1, '08:00', '09:10'),
      range(1, '11:50', '13:00'),
      range(5, '09:00', '10:00'),
      range('2026-12-21', '09:00', '10:00'),
    ]
    expect(paintAvailability(grid, value, getAvailabilityBand(grid, {}), 'remove')).toEqual([
      range(1, '08:00', '09:00'),
      range(1, '12:00', '13:00'),
      range(5, '09:00', '10:00'),
      range('2026-12-21', '09:00', '10:00'),
    ])
  })

  it('skips unavailable slots', () => {
    const grid = model({ isSlotUnavailable: (day, time) => day === 1 && time === '10:00' })
    expect(paintAvailability(grid, [], getAvailabilityBand(grid, { day: 1 }), 'add')).toEqual([
      range(1, '09:00', '10:00'),
      range(1, '10:30', '12:00'),
    ])
  })

  it('removes with auto only when every slot that can be painted is selected', () => {
    const input = {
      value: [range(1, '09:00', '10:00'), range(1, '10:30', '12:00')],
      isSlotUnavailable: (_: unknown, time: string) => time === '10:00',
    }
    const column = getAvailabilityBand(model(), { day: 1 })
    expect(getAvailabilityRectangleSelection(model(input), column)).toBe('all')
    expect(getAvailabilityPaint(model(input), 'auto', column)).toBe('remove')
    const some = model({ value: input.value })
    expect(getAvailabilityRectangleSelection(some, column)).toBe('some')
    expect(getAvailabilityPaint(some, 'auto', column)).toBe('add')
    expect(getAvailabilityPaint(some, 'remove', column)).toBe('remove')
    expect(getAvailabilityPaint(model(input), 'add', column)).toBe('add')
    const none = model({ isSlotUnavailable: () => true })
    expect(getAvailabilityRectangleSelection(none, column)).toBe('none')
  })
})

describe('keys', () => {
  const from = { day: 2, row: 3 }
  it.each([
    { key: 'ArrowUp', to: { day: 2, row: 2 } },
    { key: 'ArrowDown', to: { day: 2, row: 4 } },
    { key: 'ArrowLeft', to: { day: 1, row: 3 } },
    { key: 'ArrowRight', to: { day: 3, row: 3 } },
    { key: 'PageUp', to: { day: 2, row: 1 } },
    { key: 'PageDown', to: { day: 2, row: 5 } },
    { key: 'Home', to: { day: 0, row: 3 } },
    { key: 'End', to: { day: 6, row: 3 } },
    { key: 'Home', ctrlKey: true, to: { day: 0, row: 0 } },
    { key: 'End', ctrlKey: true, to: { day: 6, row: 5 } },
    { key: 'ArrowUp', ctrlKey: true, to: null },
    { key: 'x', to: null },
  ])('$key (ctrl: $ctrlKey) moves to $to', ({ key, ctrlKey, to }) => {
    expect(getAvailabilityKeyTarget(model(), from, key, { ctrlKey })).toEqual(to)
  })

  it('swaps left and right right to left', () => {
    const grid = model({ rtl: true })
    expect(getAvailabilityKeyTarget(grid, from, 'ArrowLeft')).toEqual({ day: 3, row: 3 })
    expect(getAvailabilityKeyTarget(grid, from, 'ArrowRight')).toEqual({ day: 1, row: 3 })
  })

  it('reaches the headers from the edges only when asked, and never the corner', () => {
    const top = { day: 0, row: 0 }
    expect(getAvailabilityKeyTarget(model(), top, 'ArrowUp')).toEqual(top)
    const headers = { headers: true }
    expect(getAvailabilityKeyTarget(model(), top, 'ArrowUp', headers)).toEqual({ day: 0, row: -1 })
    expect(getAvailabilityKeyTarget(model(), top, 'ArrowLeft', headers)).toEqual({
      day: -1,
      row: 0,
    })
    const dayHeader = { day: 0, row: -1 }
    expect(getAvailabilityKeyTarget(model(), dayHeader, 'ArrowLeft', headers)).toEqual(dayHeader)
    const timeHeader = { day: -1, row: 0 }
    expect(getAvailabilityKeyTarget(model(), timeHeader, 'ArrowUp', headers)).toEqual(timeHeader)
    expect(getAvailabilityKeyTarget(model(), timeHeader, 'ArrowRight', headers)).toEqual(top)
  })
})

describe('texts', () => {
  const responses = [
    { id: 'a', label: 'Ada', value: [range(1, '09:00', '10:00')] },
    { id: 'b', label: 'Ben', value: [range(1, '09:00', '09:30')] },
    { id: 'c', label: 'Cem', value: [range(1, '09:15', '09:30')] },
  ]

  it('names a slot by its day and times', () => {
    expect(plain(getAvailabilitySlotLabel(model(), { day: 1, row: 1 }))).toBe(
      'Monday, 9:30 AM to 10:00 AM',
    )
  })

  it('counts and names only who is free for the whole slot', () => {
    const grid = model({ responses })
    const slot = { day: 1, row: 0 }
    expect(plain(getAvailabilitySlotLabel(grid, slot))).toBe(
      'Monday, 9:00 AM to 9:30 AM, 2 of 3 available',
    )
    expect(getAvailabilitySlotDescription(grid, slot)).toBe('Ada, Ben')
    expect(getAvailabilitySlotDescription(grid, { day: 2, row: 0 })).toBe(undefined)
    const active = getAvailabilityActiveCell(grid, slot)!
    expect(active).toMatchObject({ count: 2, total: 3, level: 3 })
    expect(plain(active.text)).toBe('Monday, 9:00 AM to 9:30 AM, 2 of 3 available: Ada, Ben')
  })

  it('says that a slot is unavailable in ActiveCell, not in the name', () => {
    const grid = model({ isSlotUnavailable: () => true })
    const slot = { day: 1, row: 0 }
    expect(getAvailabilitySlotLabel(grid, slot)).not.toContain('unavailable')
    expect(getAvailabilityActiveCell(grid, slot)!.text).toMatch(/, unavailable$/)
    expect(getAvailabilityActiveCell(grid, { day: 1, row: -1 })).toBe(null)
  })

  it('tells what a rectangle of several slots did, and nothing for one', () => {
    const grid = model()
    const at = (day: number, row: number) => ({ day, row })
    expect(
      plain(getAvailabilityPaintStatus(grid, getAvailabilityRectangle(at(1, 0), at(3, 3)), 'add')),
    ).toBe('Added Monday to Wednesday, 9:00 AM to 11:00 AM')
    expect(
      plain(
        getAvailabilityPaintStatus(grid, getAvailabilityRectangle(at(1, 0), at(1, 1)), 'remove'),
      ),
    ).toBe('Removed Monday, 9:00 AM to 10:00 AM')
    expect(
      getAvailabilityPaintStatus(grid, getAvailabilityRectangle(at(1, 0), at(1, 0)), 'add'),
    ).toBe('')
  })

  it('gives each level of the legend the counts it covers', () => {
    const people = Array.from({ length: 8 }, (_, id) => ({ id: String(id), value: [] }))
    expect(getAvailabilityLegend(model({ responses: people })).map(({ text }) => text)).toEqual([
      'None',
      '1',
      '2 to 3',
      '4 to 5',
      '6 to 8',
    ])
  })

  it('gives a level no count reaches no text', () => {
    const people = ['a', 'b'].map((id) => ({ id, value: [] }))
    expect(getAvailabilityLegend(model({ responses: people })).map(({ text }) => text)).toEqual([
      'None',
      '',
      '',
      '1',
      '2',
    ])
  })
})

describe('cell attributes', () => {
  const idle = { tabStop: false, highlighted: false, preview: null }
  const slot = { day: 1, row: 0 }

  it('says whether a slot is selected', () => {
    const grid = model({ value: [range(1, '09:00', '09:30')] })
    expect(getAvailabilityCellAttributes(grid, slot, idle)).toMatchObject({
      role: 'gridcell',
      tabindex: '-1',
      'aria-selected': 'true',
      'data-selected': '',
      'data-day': '1',
      'data-time': '09:00',
      'data-hour-start': '',
    })
    expect(getAvailabilityCellAttributes(grid, { day: 1, row: 1 }, idle)['aria-selected']).toBe(
      'false',
    )
  })

  it('leaves an unavailable slot without a selection or a preview', () => {
    const attributes = getAvailabilityCellAttributes(
      model({ isSlotUnavailable: () => true }),
      slot,
      {
        ...idle,
        tabStop: true,
        preview: 'add',
      },
    )
    expect(attributes).toMatchObject({
      'aria-disabled': 'true',
      'aria-selected': undefined,
      'data-preview': undefined,
      tabindex: '0',
    })
  })

  it('reads the count in place of the selection on a read-only heat grid', () => {
    const responses = [{ id: 'a', value: [range(1, '09:00', '10:00')] }]
    const read = (input: Partial<AvailabilityGridInput>) =>
      getAvailabilityCellAttributes(model(input), slot, idle)
    expect(read({ readOnly: true, responses })['aria-selected']).toBe(undefined)
    expect(read({ responses })['aria-selected']).toBe('false')
    expect(read({ readOnly: true })['aria-selected']).toBe('false')
    expect(read({ responses })).toMatchObject({
      'data-level': '4',
      style: '--availability-grid-level: 4',
    })
  })

  it('takes a disabled grid out of the tab order', () => {
    const attributes = getAvailabilityCellAttributes(model({ disabled: true }), slot, {
      ...idle,
      tabStop: true,
    })
    expect(attributes.tabindex).toBe(undefined)
  })
})
