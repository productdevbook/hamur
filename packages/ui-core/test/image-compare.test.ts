import { describe, expect, it } from 'vitest'
import {
  getImageCompareAriaValueText,
  getImageCompareClipPaths,
  getImageCompareDividerStyle,
  getImageCompareHandleStyle,
  getImageCompareKeyDownValue,
  getImageCompareRootStyle,
  getImageCompareValue,
  getImageCompareValueAtPointer,
  getImageCompareValueText,
} from '../src/image-compare'

const LTR = { orientation: 'horizontal', rtl: false } as const
const RTL = { orientation: 'horizontal', rtl: true } as const
const VERTICAL = { orientation: 'vertical', rtl: false } as const
const REST = 'calc(100% - var(--image-compare-position))'
const AT = 'var(--image-compare-position)'

describe('getImageCompareValue', () => {
  it.each([
    { name: 'a value in range', given: 37, expected: 37 },
    { name: 'a value above 100', given: 140, expected: 100 },
    { name: 'a value below 0', given: -3, expected: 0 },
    { name: 'NaN', given: Number.NaN, expected: 50 },
    { name: 'undefined', given: undefined, expected: 50 },
  ])('gives $expected for $name', ({ given, expected }) => {
    expect(getImageCompareValue(given, 1)).toBe(expected)
  })

  it('rounds to the step', () => {
    expect(getImageCompareValue(37.4, 1)).toBe(37)
    expect(getImageCompareValue(37.3, 0.5)).toBe(37.5)
  })
})

describe('getImageCompareClipPaths', () => {
  it('clips Before to the start and After from the position, left to right', () => {
    expect(getImageCompareClipPaths(LTR)).toEqual({
      before: `inset(0 ${REST} 0 0)`,
      after: `inset(0 0 0 ${AT})`,
    })
  })

  it('mirrors the clips right to left', () => {
    expect(getImageCompareClipPaths(RTL)).toEqual({
      before: `inset(0 0 0 ${REST})`,
      after: `inset(0 ${AT} 0 0)`,
    })
  })

  it('clips Before to the top and After from the position, vertical', () => {
    expect(getImageCompareClipPaths(VERTICAL)).toEqual({
      before: `inset(0 0 ${REST} 0)`,
      after: `inset(${AT} 0 0 0)`,
    })
  })
})

describe('getImageCompareRootStyle', () => {
  it.each([0, 37.5, 100])('writes the position %s as a percent', (value) => {
    expect(getImageCompareRootStyle(value, 'horizontal', false)['--image-compare-position']).toBe(
      `${value}%`,
    )
  })

  it('lets the page pan across the axis and stops text selection while dragging', () => {
    expect(getImageCompareRootStyle(50, 'horizontal', false).touchAction).toBe('pan-y pinch-zoom')
    expect(getImageCompareRootStyle(50, 'vertical', false).touchAction).toBe('pan-x pinch-zoom')
    expect(getImageCompareRootStyle(50, 'horizontal', false).userSelect).toBe(undefined)
    expect(getImageCompareRootStyle(50, 'horizontal', true).userSelect).toBe('none')
  })
})

describe('the Divider and the Handle', () => {
  it('centre on the position from the inline start in either direction', () => {
    expect(getImageCompareDividerStyle(LTR)).toMatchObject({
      insetInlineStart: AT,
      translate: '-50%',
    })
    expect(getImageCompareDividerStyle(RTL)).toMatchObject({
      insetInlineStart: AT,
      translate: '50%',
    })
    expect(getImageCompareHandleStyle(LTR)).toMatchObject({ translate: '-50% -50%' })
    expect(getImageCompareHandleStyle(RTL)).toMatchObject({ translate: '50% -50%' })
  })

  it('sit at the position from the top when vertical', () => {
    expect(getImageCompareDividerStyle(VERTICAL)).toMatchObject({ top: AT, translate: '0 -50%' })
    expect(getImageCompareHandleStyle(VERTICAL)).toMatchObject({ top: AT, left: '50%' })
  })
})

const keyed = (
  key: string,
  layout: { orientation: 'horizontal' | 'vertical'; rtl: boolean } = LTR,
  { value = 50, shiftKey = false, step = 1 } = {},
) => getImageCompareKeyDownValue({ ...layout, key, shiftKey, value, step, largeStep: 10 })

describe('getImageCompareKeyDownValue', () => {
  it.each([
    { key: 'ArrowRight', shiftKey: false, expected: 51 },
    { key: 'ArrowUp', shiftKey: false, expected: 51 },
    { key: 'ArrowLeft', shiftKey: false, expected: 49 },
    { key: 'ArrowDown', shiftKey: false, expected: 49 },
    { key: 'ArrowRight', shiftKey: true, expected: 60 },
    { key: 'PageUp', shiftKey: false, expected: 60 },
    { key: 'PageDown', shiftKey: false, expected: 40 },
    { key: 'Home', shiftKey: false, expected: 0 },
    { key: 'End', shiftKey: false, expected: 100 },
  ])('gives $expected for $key (shift $shiftKey)', ({ key, shiftKey, expected }) => {
    expect(keyed(key, LTR, { shiftKey })).toBe(expected)
  })

  it('mirrors Left and Right in RTL and keeps Up and Down', () => {
    expect(keyed('ArrowRight', RTL)).toBe(49)
    expect(keyed('ArrowLeft', RTL)).toBe(51)
    expect(keyed('ArrowUp', RTL)).toBe(51)
  })

  it('makes Down and Page Down increase when vertical', () => {
    expect(keyed('ArrowDown', VERTICAL)).toBe(51)
    expect(keyed('ArrowUp', VERTICAL)).toBe(49)
    expect(keyed('PageDown', VERTICAL)).toBe(60)
    expect(keyed('PageUp', VERTICAL)).toBe(40)
  })

  it('clamps at both ends and moves by a fractional step', () => {
    expect(keyed('ArrowRight', LTR, { value: 100 })).toBe(100)
    expect(keyed('ArrowLeft', LTR, { value: 0 })).toBe(0)
    expect(keyed('ArrowRight', LTR, { step: 0.5 })).toBe(50.5)
  })

  it('handles no other key', () => {
    expect(keyed('Enter')).toBe(null)
  })
})

describe('getImageCompareValueAtPointer', () => {
  const rect = { left: 100, right: 300, top: 50, bottom: 150, width: 200, height: 100 }
  const at = (
    finger: { x: number; y: number },
    layout: { orientation: 'horizontal' | 'vertical'; rtl: boolean } = LTR,
    offset = 0,
  ) => getImageCompareValueAtPointer({ ...layout, rect, finger, offset, step: 1 })

  it('reads the share from the left edge', () => {
    expect(at({ x: 160, y: 100 })).toBe(30)
  })

  it('reads the share from the right edge in RTL', () => {
    expect(at({ x: 160, y: 100 }, RTL)).toBe(70)
  })

  it('reads the share from the top when vertical', () => {
    expect(at({ x: 200, y: 75 }, VERTICAL)).toBe(25)
  })

  it('snaps from the top once when the step does not divide 100', () => {
    const finger = { x: 200, y: 70 }
    expect(getImageCompareValueAtPointer({ ...VERTICAL, rect, finger, offset: 0, step: 30 })).toBe(
      30,
    )
  })

  it('keeps the offset of a press on the Handle', () => {
    expect(at({ x: 248, y: 100 }, LTR, 8)).toBe(70)
  })

  it('clamps outside the Root', () => {
    expect(at({ x: 20, y: 100 })).toBe(0)
    expect(at({ x: 400, y: 100 })).toBe(100)
  })
})

describe('the value text', () => {
  it.each(['en-US', 'de-DE', 'tr-TR'])('spells the percent in %s', (locale) => {
    expect(getImageCompareValueText(37.5, locale)).toBe(
      new Intl.NumberFormat(locale, { style: 'unit', unit: 'percent', unitDisplay: 'long' }).format(
        37.5,
      ),
    )
  })

  it('prefers getAriaValueText, then aria-valuetext, then the default', () => {
    const base = { value: 25, locale: 'en-US' }
    expect(
      getImageCompareAriaValueText({
        ...base,
        ariaValueText: 'given',
        getAriaValueText: (formatted, value) => `${formatted}/${value}`,
      }),
    ).toBe('25%/25')
    expect(getImageCompareAriaValueText({ ...base, ariaValueText: 'given' })).toBe('given')
    expect(getImageCompareAriaValueText(base)).toBe('25 percent')
  })
})
