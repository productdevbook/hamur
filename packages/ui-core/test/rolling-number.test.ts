import { describe, expect, it } from 'vitest'
import {
  finishRollingNumberDigit,
  getRollingNumberDirection,
  getRollingNumberView,
  rollRollingNumber,
  startRollingNumber,
} from '../src/rolling-number'
import type { RollingNumberPlace, RollingNumberView } from '../src/rolling-number'

/** A place as text: a glyph on its way out is `-x`, one on its way in `+x`, a leaving separator `x!`. */
const draw = (place: RollingNumberPlace) =>
  place.kind === 'text'
    ? place.text + (place.leaving ? '!' : '')
    : place.glyphs
        .map(({ text, status }) => (status ? (status === 'ending' ? '-' : '+') : '') + text)
        .join('')
const run = (view: RollingNumberView) => view.number.map(draw)
const keys = (view: RollingNumberView) => view.number.map(({ key }) => key)
const texts = (view: RollingNumberView) => [
  view.before.map(({ type, text }) => [type, text]),
  view.after.map(({ type, text }) => [type, text]),
]
const us = (value: number, format?: Intl.NumberFormatOptions) =>
  getRollingNumberView(value, 'en-US', format)
const finishAll = (view: RollingNumberView) =>
  view.number.reduce((last, { key }) => finishRollingNumberDigit(last, key), view)

const usd = { style: 'currency', currency: 'USD' } as const

describe('getRollingNumberView', () => {
  it('keys the digits by their distance from the decimal separator', () => {
    const view = us(1234.56, usd)
    expect(view.text).toBe('$1,234.56')
    expect(texts(view)).toEqual([[['currency', '$']], []])
    expect(run(view)).toEqual(['1', ',', '2', '3', '4', '.', '5', '6'])
    expect(keys(view)).toEqual([
      'integer:3',
      'group:3',
      'integer:2',
      'integer:1',
      'integer:0',
      'decimal:0',
      'fraction:0',
      'fraction:1',
    ])
    expect(view.number.map((place) => (place.kind === 'digit' ? place.position : null))).toEqual([
      5,
      null,
      4,
      3,
      2,
      null,
      1,
      0,
    ])
  })

  it.each([
    { locale: 'en-US', value: -1234.5, format: usd },
    { locale: 'en-US', value: -1234.5, format: { ...usd, currencySign: 'accounting' } as const },
    { locale: 'de-DE', value: 1234567.5, format: { style: 'currency', currency: 'EUR' } as const },
    { locale: 'en-IN', value: 1234567.5, format: undefined },
    { locale: 'en-US', value: 1234567, format: { notation: 'compact' } as const },
    { locale: 'en-US', value: 1234567, format: { notation: 'scientific' } as const },
    { locale: 'ar-EG', value: 1234567.5, format: undefined },
    { locale: 'th-TH-u-nu-thai', value: 1234567.5, format: undefined },
    { locale: 'zh-CN-u-nu-hanidec', value: 1234567.5, format: undefined },
    { locale: 'en-US-u-nu-mathsans', value: 1234567.5, format: undefined },
  ])('draws $value in $locale as Intl does, a digit to a box', ({ locale, value, format }) => {
    const formatter = new Intl.NumberFormat(locale, format)
    const view = getRollingNumberView(value, locale, format)
    expect(view.text).toBe(formatter.format(value))
    expect(view.plain).toBe(false)
    const places = [...view.before, ...view.number, ...view.after]
    expect(places.map(draw).join('')).toBe(view.text)
    expect(new Set(keys(view)).size).toBe(view.number.length)
    const digits = formatter
      .formatToParts(value)
      .filter(({ type }) => type === 'integer' || type === 'fraction')
      .flatMap((part) => Array.from(part.value))
    expect(view.number.filter(({ kind }) => kind === 'digit').map(draw)).toEqual(digits)
  })

  it('leaves the sign, the parentheses and the affixes out of the run', () => {
    expect(texts(us(-1, { ...usd, currencySign: 'accounting' }))).toEqual([
      [
        ['literal', '('],
        ['currency', '$'],
      ],
      [['literal', ')']],
    ])
    expect(texts(us(1200000, { notation: 'compact' }))).toEqual([[], [['compact', 'M']]])
    expect(texts(us(1200, { notation: 'scientific' }))[1]).toEqual([
      ['exponentSeparator', 'E'],
      ['exponentInteger', '3'],
    ])
  })

  it.each([
    { locale: 'he-IL', value: 1234.5, format: { style: 'currency', currency: 'ILS' } as const },
    { locale: 'he-IL', value: -5, format: undefined },
    { locale: 'ar-EG', value: -1234, format: undefined },
    { locale: 'ar-EG', value: 0.12, format: { style: 'percent' } as const },
    { locale: 'fa-IR', value: 1234, format: { style: 'currency', currency: 'IRR' } as const },
    { locale: 'ff-Adlm-GN', value: 1234, format: undefined },
  ])('draws $value in $locale as one text', ({ locale, value, format }) => {
    const text = new Intl.NumberFormat(locale, format).format(value)
    expect(getRollingNumberView(value, locale, format)).toMatchObject({
      text,
      plain: true,
      before: [{ type: 'literal', text }],
      number: [],
      after: [],
    })
  })

  it.each([NaN, -Infinity])('draws %s as Intl does, with no digit', (value) => {
    const view = us(value)
    expect(view.before.map(({ text }) => text).join('')).toBe(
      new Intl.NumberFormat('en-US').format(value),
    )
    expect(view.number).toEqual([])
  })

  it('gives the same object for the same value, and tells 0 from -0', () => {
    expect(us(7)).toBe(us(7))
    expect(us(0).text).toBe('0')
    expect(us(-0).text).toBe('-0')
  })
})

describe('getRollingNumberDirection', () => {
  it.each([
    { previous: 1, next: 2, trend: 'auto', direction: 'up' },
    { previous: 2, next: 1, trend: 'auto', direction: 'down' },
    { previous: -2, next: -1, trend: 'auto', direction: 'up' },
    { previous: 2, next: 1, trend: 'up', direction: 'up' },
    { previous: 1, next: 2, trend: 'down', direction: 'down' },
  ] as const)(
    '$previous to $next by $trend is $direction',
    ({ previous, next, trend, direction }) => {
      expect(getRollingNumberDirection(previous, next, trend)).toBe(direction)
    },
  )
})

describe('rollRollingNumber', () => {
  it('moves only the digits that differ', () => {
    const view = rollRollingNumber(us(1234), us(1239), 'up')
    expect(run(view)).toEqual(['1', ',', '2', '3', '-4+9'])
    expect(view).toMatchObject({ text: '1,239', changing: true, direction: 'up' })
    const digit = view.number.at(-1)!
    expect(digit).toMatchObject({
      changing: true,
      glyphs: [
        { id: 0, over: true },
        { id: 1, over: false },
      ],
    })
    const started = startRollingNumber(view)
    expect(run(started)).toEqual(['1', ',', '2', '3', '-49'])
    const done = finishRollingNumberDigit(started, 'integer:0')
    expect(run(done)).toEqual(['1', ',', '2', '3', '9'])
    expect(done).toMatchObject({ changing: false, direction: undefined })
  })

  it('adds a place from 99 to 100 and removes it on the way back', () => {
    const added = rollRollingNumber(us(99), us(100), 'up')
    expect(keys(added)).toEqual(['integer:2', 'integer:1', 'integer:0'])
    expect(run(added)).toEqual(['+1', '-9+0', '-9+0'])
    const removed = rollRollingNumber(finishAll(startRollingNumber(added)), us(99), 'down')
    expect(run(removed)).toEqual(['-1', '-0+9', '-0+9'])
    expect(removed.number[0]).toMatchObject({ glyphs: [{ over: false }] })
    expect(run(finishAll(removed))).toEqual(['9', '9'])
  })

  it('gives an entering digit another glyph than the one it has at rest', () => {
    const [entering] = rollRollingNumber(us(99), us(100), 'up').number
    const [resting] = us(100).number
    expect(entering).not.toMatchObject({
      glyphs: [{ id: resting.kind === 'digit' && resting.glyphs[0].id }],
    })
  })

  it('keeps a separator until the last leaving digit has gone', () => {
    let view = rollRollingNumber(us(12345), us(345), 'down')
    expect(run(view)).toEqual(['-1', '-2', ',!', '3', '4', '5'])
    view = finishRollingNumberDigit(view, 'integer:4')
    expect(run(view)).toEqual(['-2', ',!', '3', '4', '5'])
    view = finishRollingNumberDigit(view, 'integer:3')
    expect(run(view)).toEqual(['3', '4', '5'])
    expect(view.changing).toBe(false)
  })

  it.each([
    {
      from: 1234.56,
      to: 234,
      gone: ['fraction:0', 'fraction:1'],
      left: ['-1', ',!', '2', '3', '4'],
    },
    {
      from: 1234.56,
      to: 234,
      gone: ['integer:3'],
      left: ['2', '3', '4', '.!', '-5', '-6'],
    },
    {
      from: 1234567,
      to: 567,
      gone: ['integer:3', 'integer:4', 'integer:5'],
      left: ['-1', ',!', '5', '6', '7'],
    },
    {
      from: 1234567,
      to: 567,
      gone: ['integer:6'],
      left: ['-2', '-3', '-4', ',!', '5', '6', '7'],
    },
  ])(
    'drops a separator with its own digits while others leave: $from to $to, $gone gone',
    ({ from, to, gone, left }) => {
      const view = rollRollingNumber(us(from), us(to), 'down')
      expect(run(gone.reduce(finishRollingNumberDigit, view))).toEqual(left)
    },
  )

  it('keeps a separator inside a number that no longer groups until its digits have left', () => {
    const es = (value: number) => getRollingNumberView(value, 'es-ES')
    const view = rollRollingNumber(es(12345), es(2345), 'down')
    expect(run(view)).toEqual(['-1', '2', '.!', '3', '4', '5'])
    expect(run(finishRollingNumberDigit(view, 'integer:4'))).toEqual(['2', '3', '4', '5'])
  })

  it('orders and numbers the leaving fraction after the digits that stay', () => {
    const view = rollRollingNumber(us(1.25), us(2), 'up')
    expect(run(view)).toEqual(['-1+2', '.!', '-2', '-5'])
    expect(view.number.map((place) => place.kind === 'digit' && place.position)).toEqual([
      2,
      false,
      1,
      0,
    ])
    expect(finishAll(view).number).toMatchObject([{ position: 0 }])
  })

  it('drops the older glyph when the value changes during a roll', () => {
    const first = startRollingNumber(rollRollingNumber(us(1), us(2), 'up'))
    expect(run(first)).toEqual(['-12'])
    const second = rollRollingNumber(first, us(3), 'up')
    expect(run(second)).toEqual(['-2+3'])
    expect(second.number[0]).toMatchObject({ glyphs: [{ id: 1 }, { id: 2 }] })
  })

  it('leaves a digit that is still moving alone when another changes', () => {
    const first = startRollingNumber(rollRollingNumber(us(11), us(12), 'up'))
    const second = rollRollingNumber(first, us(22), 'up')
    expect(run(second)).toEqual(['-1+2', '-12'])
    expect(second.number[1]).toBe(first.number[1])
  })

  it('brings back a digit that is on its way out', () => {
    const leaving = rollRollingNumber(us(10), us(9), 'down')
    expect(run(rollRollingNumber(leaving, us(10), 'up'))).toEqual(['-1+1', '-9+0'])
  })

  it('swaps a sign at once and moves nothing for it', () => {
    const view = rollRollingNumber(us(5), us(-5), 'down')
    expect(texts(view)).toEqual([[['minusSign', '-']], []])
    expect(run(view)).toEqual(['5'])
    expect(view).toMatchObject({ changing: false, direction: undefined })
  })

  it('keeps the direction of a roll that a sign change does not add to', () => {
    const rolling = rollRollingNumber(us(4), us(5), 'up')
    expect(rollRollingNumber(rolling, us(-5), 'down').direction).toBe('up')
  })

  it.each([
    { from: us(5), to: us(NaN) },
    { from: us(Infinity), to: us(5) },
    { from: getRollingNumberView(5, 'he-IL'), to: getRollingNumberView(-5, 'he-IL') },
  ])('does not move from $from.text to $to.text', ({ from, to }) => {
    expect(rollRollingNumber(from, to, 'up')).toBe(to)
  })
})
