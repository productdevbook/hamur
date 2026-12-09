import { describe, expect, it } from 'vitest'
import { getColorSwatchModel } from '../src/colorSwatch'
import {
  getColorSwatchPickerKeyDownIndex,
  getColorSwatchPickerModel,
  isColorSwatchChecked,
} from '../src/colorSwatchPicker'

const ITEMS = [
  { value: '#ef4444' },
  { value: '#ff0000' },
  { value: '#22c55e' },
  { value: '#3b82f6' },
]

function swatchKey(name: string, index: number, options = {}) {
  return getColorSwatchPickerKeyDownIndex({
    key: name,
    index,
    items: ITEMS,
    rtl: false,
    loopFocus: true,
    ...options,
  })
}

describe('isColorSwatchChecked', () => {
  it('checks by parsed equality, not by the string', () => {
    expect(isColorSwatchChecked('#ff0000', '#F00')).toBe(true)
    expect(isColorSwatchChecked('#ff0000', 'rgb(255 0 0)')).toBe(true)
    expect(isColorSwatchChecked('red', 'hsl(0 100% 50%)')).toBe(true)
    expect(isColorSwatchChecked('#ff0000', '#fe0000')).toBe(false)
    expect(isColorSwatchChecked('#ff0000', '#ff000080')).toBe(false)
  })

  it('checks nothing for null or a string that does not parse', () => {
    expect(isColorSwatchChecked('#ff0000', null)).toBe(false)
    expect(isColorSwatchChecked('#000000', null)).toBe(false)
    expect(isColorSwatchChecked('#ff0000', undefined)).toBe(false)
    expect(isColorSwatchChecked('nope', 'nope')).toBe(false)
  })
})

describe('getColorSwatchPickerModel', () => {
  it('finds the checked item and puts the tab stop on it', () => {
    expect(getColorSwatchPickerModel({ value: '#F00', items: ITEMS })).toEqual({
      checkedIndex: 1,
      tabStopIndex: 1,
    })
  })

  it('checks none for null or a color no item has, the tab stop on the first enabled', () => {
    const items = [{ value: '#ef4444', disabled: true }, ...ITEMS.slice(1)]
    expect(getColorSwatchPickerModel({ value: null, items })).toEqual({
      checkedIndex: -1,
      tabStopIndex: 1,
    })
    expect(getColorSwatchPickerModel({ value: '#123456', items: ITEMS })).toEqual({
      checkedIndex: -1,
      tabStopIndex: 0,
    })
  })

  it('moves the tab stop off a disabled checked item', () => {
    const items = ITEMS.map((item, i) => (i === 1 ? { ...item, disabled: true } : item))
    expect(getColorSwatchPickerModel({ value: '#ff0000', items })).toEqual({
      checkedIndex: 1,
      tabStopIndex: 0,
    })
    expect(getColorSwatchPickerModel({ value: '#ff0000', items: ITEMS, disabled: true })).toEqual({
      checkedIndex: 1,
      tabStopIndex: -1,
    })
  })
})

describe('getColorSwatchPickerKeyDownIndex', () => {
  it('moves forward with Right and Down, back with Left and Up', () => {
    expect(swatchKey('ArrowRight', 1)).toBe(2)
    expect(swatchKey('ArrowDown', 1)).toBe(2)
    expect(swatchKey('ArrowLeft', 1)).toBe(0)
    expect(swatchKey('ArrowUp', 1)).toBe(0)
  })

  it('wraps with loopFocus and stops without it', () => {
    expect(swatchKey('ArrowRight', 3)).toBe(0)
    expect(swatchKey('ArrowLeft', 0)).toBe(3)
    expect(swatchKey('ArrowRight', 3, { loopFocus: false })).toBe(null)
    expect(swatchKey('ArrowLeft', 0, { loopFocus: false })).toBe(null)
  })

  it('mirrors Left and Right in RTL', () => {
    expect(swatchKey('ArrowRight', 1, { rtl: true })).toBe(0)
    expect(swatchKey('ArrowLeft', 1, { rtl: true })).toBe(2)
    expect(swatchKey('ArrowDown', 1, { rtl: true })).toBe(2)
  })

  it('skips disabled items and ignores other keys', () => {
    const items = ITEMS.map((item, i) => (i === 2 ? { ...item, disabled: true } : item))
    expect(swatchKey('ArrowRight', 1, { items })).toBe(3)
    expect(swatchKey('Enter', 1)).toBe(null)
    expect(swatchKey(' ', 1)).toBe(null)
  })
})

describe('getColorSwatchModel', () => {
  it('names a color by its description and sets the variables', () => {
    expect(getColorSwatchModel({ color: '#336699' })).toEqual({
      color: { space: 'srgb', coords: [0.2, 0.4, 0.6], alpha: 1 },
      empty: false,
      transparent: false,
      css: 'rgb(51 102 153)',
      cssOpaque: 'rgb(51 102 153)',
      label: 'dark blue',
    })
  })

  it('marks a transparent color', () => {
    const model = getColorSwatchModel({ color: '#33669980' })
    expect(model.transparent).toBe(true)
    expect(model.css).toBe('rgb(51 102 153 / 0.5)')
    expect(model.cssOpaque).toBe('rgb(51 102 153)')
    expect(model.label).toBe('dark blue, 50% transparent')
  })

  it('names no color by labels.noColor', () => {
    for (const color of [null, 'nope']) {
      expect(getColorSwatchModel({ color, labels: { noColor: 'Kein' } })).toMatchObject({
        empty: true,
        css: 'transparent',
        label: 'Kein',
      })
    }
  })

  it('uses getColorName and the label words', () => {
    expect(getColorSwatchModel({ color: '#ef4444', getColorName: () => 'red-500' }).label).toBe(
      'red-500',
    )
    expect(
      getColorSwatchModel({ color: '#ef444480', getColorName: () => 'red-500', locale: 'en-US' })
        .label,
    ).toBe('red-500, 50% transparent')
    expect(getColorSwatchModel({ color: '#000', labels: { colorBlack: 'schwarz' } }).label).toBe(
      'schwarz',
    )
  })
})
