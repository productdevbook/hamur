import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RATING_DISPLAY_LABELS,
  DEFAULT_RATING_LABELS,
  formatRatingItemFill,
  formatRatingLabel,
  getRatingCheckedItem,
  getRatingDisplayModel,
  getRatingFormValue,
  getRatingItemFill,
  getRatingItemState,
  getRatingKeyDownValue,
  getRatingLabels,
  getRatingMax,
  getRatingModel,
  getRatingPressValue,
  getRatingScale,
  getRatingSelectValue,
  getRatingStep,
  getRatingValueAtFraction,
  getRatingValueText,
  getRatingValues,
  isRatingItemDisabled,
  normalizeRatingValue,
} from '../src/rating'
import type { RatingInput, RatingKeyDownOptions, RatingScale } from '../src/rating'

const STEPS = [1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8, 1 / 9, 1 / 10]
const MAXES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

function scaleOf(max = 5, step = 1, min?: number): RatingScale {
  const { stepValid, ...scale } = getRatingScale({ max, step, min })
  return scale
}

function model(overrides: Partial<RatingInput> = {}) {
  return getRatingModel({
    value: null,
    max: 5,
    step: 1,
    disabled: false,
    readOnly: false,
    required: false,
    allowClear: false,
    ...overrides,
  })
}

function key(name: string, options: Partial<RatingKeyDownOptions> = {}) {
  return getRatingKeyDownValue({
    key: name,
    value: null,
    scale: scaleOf(),
    orientation: 'horizontal',
    direction: 'ltr',
    loopFocus: false,
    allowClear: false,
    ...options,
  })
}

describe('getRatingStep', () => {
  it.each(STEPS.map((step, i) => ({ step, divisions: i + 1 })))(
    'keeps the allowed step 1/$divisions',
    ({ step, divisions }) => {
      expect(getRatingStep(step)).toEqual({ step, divisions, valid: true })
    },
  )

  it.each([
    { step: 0.3, divisions: 3 },
    { step: 0.7, divisions: 2 },
    { step: 2, divisions: 1 },
    { step: 0.01, divisions: 10 },
    { step: 0.45, divisions: 2 },
  ])('rounds $step to the nearest allowed step, 1/$divisions', ({ step, divisions }) => {
    const result = getRatingStep(step)
    expect(result.divisions).toBe(divisions)
    expect(result.valid).toBe(false)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('treats %s as 1', (step) => {
    expect(getRatingStep(step)).toEqual({ step: 1, divisions: 1, valid: false })
  })
})

describe('getRatingMax', () => {
  it.each([
    { max: 5, expected: 5 },
    { max: 7.9, expected: 7 },
    { max: 0, expected: 1 },
    { max: Number.NaN, expected: 1 },
  ])('gives $expected for $max', ({ max, expected }) => {
    expect(getRatingMax(max)).toBe(expected)
  })
})

describe('the grid', () => {
  const cases = MAXES.flatMap((max) => STEPS.map((step) => ({ max, step })))

  it.each(cases)('max $max, step $step: the values go from step to max', ({ max, step }) => {
    const scale = scaleOf(max, step)
    const values = getRatingValues(scale)
    expect(values.length).toBe(Math.round(max / step))
    expect(values[0]).toBe(scale.step)
    expect(values[values.length - 1]).toBe(max)
  })

  it.each(cases)(
    'max $max, step $step: every grid value and null round to themselves, check ceil(value) and fill to the value',
    ({ max, step }) => {
      const scale = scaleOf(max, step)
      for (const value of [null, ...getRatingValues(scale)]) {
        expect(normalizeRatingValue(value, scale)).toBe(value)
        const checked = getRatingCheckedItem(value)
        expect(checked).toBe(value == null ? null : Math.ceil(value - 1e-9))
        const m = model({ value, max, step })
        let sum = 0
        let checkedCount = 0
        for (let index = 1; index <= max; index += 1) {
          const item = getRatingItemState(m, index)
          sum += item.fraction
          if (item.checked) {
            checkedCount += 1
          }
          expect(item.fill).toBe(
            item.fraction === 1 ? 'full' : item.fraction === 0 ? 'empty' : 'partial',
          )
        }
        expect(sum).toBeCloseTo(value ?? 0, 9)
        expect(checkedCount).toBe(value == null ? 0 : 1)
      }
    },
  )

  it.each([
    { value: 3.7, step: 1, expected: 4 },
    { value: 3.5, step: 1, expected: 4 },
    { value: 3.49, step: 1, expected: 3 },
    { value: 2.25, step: 0.5, expected: 2.5 },
    { value: 0.35, step: 0.1, expected: 0.4 },
    { value: 7, step: 1, expected: 5 },
    { value: 0, step: 1, expected: 1 },
    { value: -3, step: 0.5, expected: 0.5 },
    { value: Number.NaN, step: 1, expected: null },
    { value: undefined, step: 1, expected: null },
  ])('normalizes $value with step $step to $expected', ({ value, step, expected }) => {
    expect(normalizeRatingValue(value, scaleOf(5, step))).toBe(expected)
  })

  it('clamps to min, rounded onto the grid', () => {
    const scale = scaleOf(5, 0.5, 2.2)
    expect(scale.min).toBe(2)
    expect(normalizeRatingValue(1, scale)).toBe(2)
    expect(getRatingValues(scale)[0]).toBe(2)
  })

  it('marks a value shown rounded as adjusted, and an invalid step', () => {
    expect(model({ value: 3 }).adjusted).toBe(false)
    expect(model({ value: null }).adjusted).toBe(false)
    expect(model({ value: 3.7 }).adjusted).toBe(true)
    expect(model({ step: 0.3 }).stepValid).toBe(false)
    expect(model({ step: 0.5 }).stepValid).toBe(true)
  })
})

describe('getRatingItemFill', () => {
  it('fills stars from a value of 2.5 out of 5', () => {
    expect([1, 2, 3, 4, 5].map((index) => getRatingItemFill(2.5, index))).toEqual([
      { fill: 'full', fraction: 1 },
      { fill: 'full', fraction: 1 },
      { fill: 'partial', fraction: 0.5 },
      { fill: 'empty', fraction: 0 },
      { fill: 'empty', fraction: 0 },
    ])
  })

  it('fills any value for RatingDisplay', () => {
    const fill = getRatingItemFill(4.3, 5)
    expect(fill.fill).toBe('partial')
    expect(formatRatingItemFill(fill.fraction)).toBe('30%')
    expect(formatRatingItemFill(1)).toBe('100%')
    expect(formatRatingItemFill(0)).toBe('0%')
  })

  it('leaves every star empty for no rating', () => {
    expect(getRatingItemFill(null, 1)).toEqual({ fill: 'empty', fraction: 0 })
  })
})

describe('getRatingValueAtFraction', () => {
  it.each(STEPS.map((step, i) => ({ step, n: i + 1 })))(
    'step 1/$n: the fraction at 0, each step boundary and 1 of star 3',
    ({ step, n }) => {
      const scale = scaleOf(5, step)
      expect(getRatingValueAtFraction({ index: 3, fraction: 0, scale })).toBeCloseTo(2 + step, 9)
      for (let k = 1; k <= n; k += 1) {
        expect(getRatingValueAtFraction({ index: 3, fraction: k / n, scale })).toBeCloseTo(
          2 + k / n,
          9,
        )
        if (k < n) {
          expect(getRatingValueAtFraction({ index: 3, fraction: k / n + 1e-6, scale })).toBeCloseTo(
            2 + (k + 1) / n,
            9,
          )
        }
      }
      expect(getRatingValueAtFraction({ index: 3, fraction: 1, scale })).toBe(3)
    },
  )

  it('gives 2.5 at 25% and 3 at 75% of star 3 with step 0.5', () => {
    const scale = scaleOf(5, 0.5)
    expect(getRatingValueAtFraction({ index: 3, fraction: 0.25, scale })).toBe(2.5)
    expect(getRatingValueAtFraction({ index: 3, fraction: 0.75, scale })).toBe(3)
  })

  it('gives the whole star for a zero-size star (NaN) and with step 1', () => {
    expect(
      getRatingValueAtFraction({ index: 3, fraction: Number.NaN, scale: scaleOf(5, 0.5) }),
    ).toBe(3)
    expect(getRatingValueAtFraction({ index: 3, fraction: 0.1, scale: scaleOf() })).toBe(3)
  })

  it('gives at least min', () => {
    expect(getRatingValueAtFraction({ index: 2, fraction: 0.1, scale: scaleOf(5, 0.5, 2) })).toBe(2)
  })
})

describe('getRatingPressValue and getRatingSelectValue', () => {
  it('clears a press that gives the current value only with allowClear', () => {
    const scale = scaleOf()
    expect(getRatingPressValue({ index: 3, fraction: 1, value: 3, scale, allowClear: true })).toBe(
      null,
    )
    expect(getRatingPressValue({ index: 3, fraction: 1, value: 3, scale, allowClear: false })).toBe(
      3,
    )
    expect(getRatingPressValue({ index: 4, fraction: 1, value: 3, scale, allowClear: true })).toBe(
      4,
    )
  })

  it('selects the whole star, keeps an exact value in it, and clears the checked star with allowClear', () => {
    expect(getRatingSelectValue({ index: 4, value: 2.5, allowClear: false })).toBe(4)
    expect(getRatingSelectValue({ index: 3, value: 2.5, allowClear: false })).toBe(2.5)
    expect(getRatingSelectValue({ index: 3, value: 2.5, allowClear: true })).toBe(null)
    expect(getRatingSelectValue({ index: 1, value: null, allowClear: true })).toBe(1)
  })
})

describe('getRatingKeyDownValue', () => {
  it.each([
    { name: 'ArrowRight', direction: 'ltr', expected: 4 },
    { name: 'ArrowLeft', direction: 'ltr', expected: 2 },
    { name: 'ArrowRight', direction: 'rtl', expected: 2 },
    { name: 'ArrowLeft', direction: 'rtl', expected: 4 },
    { name: 'ArrowDown', direction: 'ltr', expected: 4 },
    { name: 'ArrowUp', direction: 'ltr', expected: 2 },
    { name: 'ArrowDown', direction: 'rtl', expected: 4 },
    { name: 'ArrowUp', direction: 'rtl', expected: 2 },
    { name: 'Home', direction: 'ltr', expected: 1 },
    { name: 'End', direction: 'rtl', expected: 5 },
    { name: 'a', direction: 'ltr', expected: undefined },
  ] as const)(
    'horizontal $direction: $name from 3 gives $expected',
    ({ name, direction, expected }) => {
      expect(key(name, { value: 3, direction })).toBe(expected)
    },
  )

  it.each([
    { name: 'ArrowDown', expected: 4 },
    { name: 'ArrowUp', expected: 2 },
    { name: 'ArrowRight', expected: undefined },
    { name: 'ArrowLeft', expected: undefined },
  ])('vertical: $name from 3 gives $expected', ({ name, expected }) => {
    expect(key(name, { value: 3, orientation: 'vertical', direction: 'rtl' })).toBe(expected)
  })

  it.each(
    MAXES.flatMap((max) =>
      STEPS.flatMap((step) =>
        [false, true].flatMap((loopFocus) =>
          (['ltr', 'rtl'] as const).map((direction) => ({ max, step, loopFocus, direction })),
        ),
      ),
    ),
  )(
    'max $max, step $step, loopFocus $loopFocus, $direction: the arrows step through the grid and stop or wrap at the ends',
    ({ max, step, loopFocus, direction }) => {
      const scale = scaleOf(max, step)
      const values = getRatingValues(scale)
      const raise = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
      const lower = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
      const options = { scale, loopFocus, direction }
      values.forEach((value, i) => {
        const up = key(raise, { ...options, value })
        const down = key(lower, { ...options, value })
        expect(up).toBe(i === values.length - 1 ? (loopFocus ? values[0] : value) : values[i + 1])
        expect(down).toBe(i === 0 ? (loopFocus ? values[values.length - 1] : value) : values[i - 1])
      })
      expect(key(raise, { ...options, value: null })).toBe(values[0])
      expect(key(lower, { ...options, value: null })).toBe(
        loopFocus ? values[values.length - 1] : values[0],
      )
      expect(key('Home', { ...options, value: max })).toBe(values[0])
      expect(key('End', { ...options, value: null })).toBe(max)
    },
  )

  it('skips the values of disabled stars and of stars below min', () => {
    expect(key('ArrowRight', { value: 2, disabledItems: [3, 4] })).toBe(5)
    expect(key('ArrowLeft', { value: 5, disabledItems: [3, 4] })).toBe(2)
    expect(key('ArrowRight', { value: 5, disabledItems: [1], loopFocus: true })).toBe(2)
    expect(key('Home', { disabledItems: [1] })).toBe(2)
    expect(key('End', { disabledItems: [5] })).toBe(4)
    expect(key('ArrowRight', { value: 2, scale: scaleOf(5, 0.5), disabledItems: [3] })).toBe(3.5)
    expect(key('Home', { scale: scaleOf(5, 1, 3) })).toBe(3)
    expect(key('ArrowLeft', { value: 3, scale: scaleOf(5, 1, 3) })).toBe(3)
  })

  it('keeps the value when every star is disabled', () => {
    expect(key('ArrowRight', { value: 2, disabledItems: [1, 2, 3, 4, 5] })).toBe(2)
  })

  it('sets the whole value of a digit from 1 to max, and clears with 0 only with allowClear', () => {
    expect(key('4', { value: 2.5, scale: scaleOf(5, 0.5) })).toBe(4)
    expect(key('1')).toBe(1)
    expect(key('6')).toBe(undefined)
    expect(key('3', { disabledItems: [3] })).toBe(undefined)
    expect(key('1', { scale: scaleOf(5, 1, 2) })).toBe(undefined)
    expect(key('0', { value: 3 })).toBe(undefined)
    expect(key('0', { value: 3, allowClear: true })).toBe(null)
  })
})

describe('isRatingItemDisabled', () => {
  it('disables a star of a disabled rating, a disabled star, one past max and one below min', () => {
    const scale = scaleOf(5, 0.5, 2.5)
    const options = { scale, disabled: false, disabledItems: [4] }
    expect([1, 2, 3, 4, 5, 6].map((index) => isRatingItemDisabled(index, options))).toEqual([
      true,
      true,
      false,
      true,
      false,
      true,
    ])
    expect(isRatingItemDisabled(3, { ...options, disabled: true })).toBe(true)
  })
})

describe('getRatingModel', () => {
  it('puts the tab stop on the checked star, else the first enabled one', () => {
    expect(model({ value: 3 }).tabStop).toBe(3)
    expect(model({ value: 2.5, step: 0.5 }).tabStop).toBe(3)
    expect(model().tabStop).toBe(1)
    expect(model({ disabledItems: [1, 2] }).tabStop).toBe(3)
    expect(model({ value: 2, disabledItems: [2] }).tabStop).toBe(1)
    expect(model({ min: 3 }).tabStop).toBe(3)
    expect(model({ value: 3, disabled: true }).tabStop).toBe(null)
    expect(model({ value: 3, readOnly: true }).tabStop).toBe(3)
  })

  it('shows the preview over the value, without moving the checked star', () => {
    const m = model({ value: 2, previewValue: 4 })
    expect(m.shownValue).toBe(4)
    expect(m.checkedItem).toBe(2)
    expect(getRatingItemState(m, 4)).toMatchObject({ checked: false, fill: 'full' })
    expect(getRatingItemState(m, 2)).toMatchObject({ checked: true, fill: 'full' })
    expect(model({ value: 2 }).shownValue).toBe(2)
  })
})

describe('names', () => {
  it('has the English defaults', () => {
    expect(DEFAULT_RATING_LABELS).toEqual({
      item: '{value} stars',
      itemOne: '{value} star',
      clear: 'Clear rating',
      value: '{value} out of {max}',
    })
    expect(DEFAULT_RATING_DISPLAY_LABELS).toEqual({ root: 'Rated {value} out of {max}' })
  })

  it('names each star by its value, with itemOne for 1 and the exact value on the checked star', () => {
    const m = model({ value: 2.5, step: 0.5, locale: 'en-US' })
    expect([1, 2, 3, 4].map((index) => getRatingItemState(m, index).label)).toEqual([
      '1 star',
      '2 stars',
      '2.5 stars',
      '4 stars',
    ])
    expect(getRatingItemState(model({ value: 1, locale: 'en-US' }), 1).label).toBe('1 star')
    expect(getRatingItemState(model({ value: 0.5, step: 0.5, locale: 'en-US' }), 1).label).toBe(
      '0.5 stars',
    )
  })

  it('formats the numbers with the locale', () => {
    const m = model({ value: 2.5, step: 0.5, locale: 'de-DE', labels: { item: '{value} Sterne' } })
    expect(getRatingItemState(m, 3).label).toBe('2,5 Sterne')
    expect(formatRatingLabel('{value} von {max}', { value: 4.25, max: 5 }, 'de-DE')).toBe(
      '4,25 von 5',
    )
  })

  it('keeps the defaults for undefined overrides', () => {
    expect(getRatingLabels({ clear: undefined, item: 'x' })).toEqual({
      ...DEFAULT_RATING_LABELS,
      item: 'x',
    })
  })

  it('writes the Value text for the shown value, empty for no rating', () => {
    expect(getRatingValueText(model({ value: 3, locale: 'en-US' }))).toBe('3 out of 5')
    expect(getRatingValueText(model({ value: 3, previewValue: 4, locale: 'en-US' }))).toBe(
      '4 out of 5',
    )
    expect(getRatingValueText(model())).toBe('')
  })
})

describe('getRatingFormValue', () => {
  it('submits the value, empty for no rating', () => {
    expect(getRatingFormValue(2.5)).toBe('2.5')
    expect(getRatingFormValue(null)).toBe('')
  })
})

describe('getRatingDisplayModel', () => {
  it('names the image and clamps the value to 0..max', () => {
    expect(getRatingDisplayModel({ value: 4.3, max: 5, locale: 'en-US' }).label).toBe(
      'Rated 4.3 out of 5',
    )
    expect(getRatingDisplayModel({ value: 9, max: 5 }).value).toBe(5)
    expect(getRatingDisplayModel({ value: -1, max: 5 }).value).toBe(0)
    expect(getRatingDisplayModel({ value: Number.NaN, max: 5 }).value).toBe(0)
    expect(
      getRatingDisplayModel({
        value: 4.3,
        max: 5,
        locale: 'de-DE',
        labels: { root: '{value}/{max}' },
      }).label,
    ).toBe('4,3/5')
  })
})
