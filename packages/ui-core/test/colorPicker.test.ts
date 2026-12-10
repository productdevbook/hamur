import { describe, expect, it } from 'vitest'
import type { WorkingColor } from '../src/color'
import {
  DEFAULT_COLOR_PICKER_LABELS,
  createColorPickerChangeDetails,
  formatColorChannelValue,
  formatColorPickerLabel,
  getColorAreaChannels,
  getColorAreaKeyDownValue,
  getColorAreaState,
  getColorAreaValueAtPointer,
  getColorAreaValueText,
  getColorChannelKeyDownValue,
  getColorChannelState,
  getColorChannelStepRange,
  getColorChannelValueAtPointer,
  getColorChannelValueText,
  getColorPickerChannelLabel,
  getColorPickerEyeDropperColor,
  getColorPickerFormValue,
  getColorPickerInputCommit,
  getColorPickerInputText,
  getColorPickerLabels,
  getColorPickerModel,
  getColorPickerTriggerLabel,
  getColorPickerValue,
  getColorPointerStep,
  getColorWheelAngle,
  getColorWheelThumbPosition,
  getColorWheelValueAtPointer,
  setColorAreaValue,
} from '../src/colorPicker'
import type { ColorPickerInput } from '../src/colorPicker'
import { roundColorChannelValue } from '../src/colorPicker'
import { REASONS } from '../src/events'

function model(overrides: Partial<ColorPickerInput> = {}) {
  return getColorPickerModel({
    value: '#336699',
    format: 'hex',
    colorSpace: 'hsv',
    gamut: 'srgb',
    disabled: false,
    readOnly: false,
    required: false,
    locale: 'en-US',
    ...overrides,
  })
}

function withColor(coords: [number, number, number], overrides: Partial<ColorPickerInput> = {}) {
  const color: WorkingColor = { space: 'hsv', coords, alpha: 1 }
  return model({ color, ...overrides })
}

const RECT = { left: 0, right: 200, top: 0, bottom: 100, width: 200, height: 100 }

function areaKey(name: string, coords: [number, number, number], options = {}) {
  return getColorAreaKeyDownValue({
    key: name,
    shiftKey: false,
    rtl: false,
    area: getColorAreaState(withColor(coords)),
    ...options,
  })
}

function hueKey(key: string, value: number, rtl = false) {
  return getColorChannelKeyDownValue({
    key,
    shiftKey: false,
    rtl,
    value,
    range: getColorChannelStepRange('hue'),
  })
}

describe('labels', () => {
  it('merges the overrides, ignoring undefined', () => {
    const labels = getColorPickerLabels({ hue: 'Farbton', saturation: undefined, blue: 'Blau' })
    expect(labels.hue).toBe('Farbton')
    expect(labels.saturation).toBe('Saturation')
    expect(labels.blue).toBe('Blau')
    expect(labels.red).toBe('Red')
    expect(getColorPickerLabels(undefined)).toEqual(DEFAULT_COLOR_PICKER_LABELS)
  })

  it('has the English defaults', () => {
    expect(DEFAULT_COLOR_PICKER_LABELS).toMatchObject({
      areaRoleDescription: '2D slider',
      channelValue: '{channel}: {value}',
      colorName: '{lightness} {chroma} {hue}',
      transparentColorName: '{color}, {percent} transparent',
      noColor: 'No color',
      trigger: 'Choose color',
      eyeDropper: 'Pick a color from the screen',
      input: 'Color',
      alpha: 'Alpha',
    })
  })

  it('fills templates and leaves unknown names', () => {
    expect(formatColorPickerLabel('{channel}: {value} {other}', { channel: 'Hue', value: 3 })).toBe(
      'Hue: 3 {other}',
    )
  })

  it('formats channel values with the locale', () => {
    expect(formatColorChannelValue(210.4, 'hue', 'en-US')).toBe('210°')
    expect(formatColorChannelValue(66.67, 'saturation', 'en-US')).toBe('67%')
    expect(formatColorChannelValue(66.67, 'saturation', 'de-DE')).toBe(
      new Intl.NumberFormat('de-DE', { style: 'unit', unit: 'percent' }).format(67),
    )
    expect(formatColorChannelValue(0.5, 'alpha', 'en-US')).toBe('50%')
    expect(formatColorChannelValue(0.12345, 'chroma', 'de-DE')).toBe('0,123')
    expect(formatColorChannelValue(51.2, 'red', 'en-US')).toBe('51')
  })
})

describe('getColorPickerModel', () => {
  it('parses the value into the working space', () => {
    const m = model()
    expect(m.empty).toBe(false)
    expect(m.value).toBe('#336699')
    expect(m.color.space).toBe('hsv')
    expect(m.color.coords[0]).toBeCloseTo(210, 6)
    expect(m.color.coords[1]).toBeCloseTo(66.667, 3)
    expect(m.color.coords[2]).toBeCloseTo(60, 6)
    expect(m.css).toBe('rgb(51 102 153)')
    expect(m.description).toBe('dark blue')
  })

  it('uses the kept working color over the value', () => {
    const color: WorkingColor = { space: 'hsv', coords: [210, 66.67, 0], alpha: 1 }
    const m = model({ value: '#000000', color })
    expect(m.color).toBe(color)
  })

  it('parses the value when the kept color is in another space', () => {
    const color: WorkingColor = { space: 'hsl', coords: [0, 100, 50], alpha: 1 }
    expect(model({ color }).color.space).toBe('hsv')
  })

  it('shows opaque black with no color, named by labels.noColor', () => {
    for (const value of [null, 'nope']) {
      const m = model({ value })
      expect(m.empty).toBe(true)
      expect(m.value).toBe(null)
      expect(m.color).toEqual({ space: 'hsv', coords: [0, 0, 0], alpha: 1 })
      expect(m.css).toBe('rgb(0 0 0)')
      expect(m.description).toBe('No color')
    }
  })

  it('names the color with getColorName when given', () => {
    const m = model({ getColorName: (color) => `token ${color.space}` })
    expect(m.description).toBe('token hsv')
  })

  it('adds the transparency to a getColorName name below alpha 1', () => {
    const m = model({ value: '#33669940', getColorName: () => 'Ocean', locale: 'en-US' })
    expect(m.description).toBe('Ocean, 75% transparent')
    expect(
      model({
        value: '#33669940',
        getColorName: () => 'Ocean',
        labels: { transparentColorName: '{color} ({percent})' },
      }).description,
    ).toBe('Ocean (75%)')
  })

  it('sets the opaque variable at alpha 1', () => {
    const m = model({ value: '#33669980' })
    expect(m.css).toBe('rgb(51 102 153 / 0.5)')
    expect(m.cssOpaque).toBe('rgb(51 102 153)')
    expect(m.description).toBe('dark blue, 50% transparent')
  })

  it('flags an oklch color outside the gamut and shows it mapped', () => {
    const m = model({ value: 'oklch(0.7 0.35 150)', colorSpace: 'oklch' })
    expect(m.outOfGamut).toBe(true)
    expect(m.color.coords).toEqual([0.7, 0.35, 150])
    expect(m.displayColor.coords[1]).toBeLessThan(0.35)
    expect(m.displayColor.coords[2]).toBe(150)
    const wide = model({ value: 'oklch(0.7 0.2 150)', colorSpace: 'oklch', gamut: 'display-p3' })
    expect(wide.outOfGamut).toBe(false)
    expect(wide.css).toMatch(/^color\(display-p3 /)
    expect(model().outOfGamut).toBe(false)
  })

  it('emits the value in the format, mapped into the gamut', () => {
    const m = model()
    expect(getColorPickerValue(m.color, 'hex')).toBe('#336699')
    expect(getColorPickerValue(m.color, 'rgb')).toBe('rgb(51 102 153)')
    expect(getColorPickerValue(null, 'hex')).toBe(null)
    const wide: WorkingColor = { space: 'oklch', coords: [0.7, 0.35, 150], alpha: 1 }
    expect(getColorPickerValue(wide, 'oklch', 'srgb')).not.toBe('oklch(70% 0.35 150)')
    expect(getColorPickerValue(wide, 'oklch', 'srgb')).toMatch(/^oklch\(70% 0\.\d+ 150\)$/)
  })

  it('submits the value, or the empty string for no color', () => {
    expect(getColorPickerFormValue('#336699')).toBe('#336699')
    expect(getColorPickerFormValue(null)).toBe('')
  })

  it('shows the value in Input in its format', () => {
    expect(getColorPickerInputText(model())).toBe('#336699')
    expect(getColorPickerInputText(model(), 'rgb')).toBe('rgb(51 102 153)')
    expect(getColorPickerInputText(model({ value: null }))).toBe('')
  })

  it('names the Trigger with the color', () => {
    expect(getColorPickerTriggerLabel(model())).toBe('Choose color, dark blue')
    expect(getColorPickerTriggerLabel(model({ value: null }))).toBe('Choose color, No color')
  })

  it('names an Area input by its channel, after the picker label', () => {
    expect(getColorPickerChannelLabel(model(), 'saturation', 'Background')).toBe(
      'Background, Saturation',
    )
    expect(getColorPickerChannelLabel(model(), 'saturation')).toBe('Saturation')
  })
})

describe('commits', () => {
  const current: WorkingColor = { space: 'hsv', coords: [210, 66.67, 60], alpha: 0.5 }

  it('clears on empty text and rejects text that does not parse', () => {
    expect(getColorPickerInputCommit({ text: '  ', color: current, colorSpace: 'hsv' })).toEqual({
      type: 'clear',
    })
    expect(getColorPickerInputCommit({ text: '#33', color: current, colorSpace: 'hsv' })).toEqual({
      type: 'invalid',
    })
  })

  it('keeps the current alpha for hex without alpha digits', () => {
    for (const text of ['#f00', '#FF0000']) {
      const commit = getColorPickerInputCommit({ text, color: current, colorSpace: 'hsv' })
      expect(commit.type === 'color' && commit.color.alpha).toBe(0.5)
    }
  })

  it('takes the alpha the text gives', () => {
    const hex8 = getColorPickerInputCommit({ text: '#ff000080', color: current, colorSpace: 'hsv' })
    expect(hex8.type === 'color' && hex8.color.alpha).toBeCloseTo(128 / 255, 6)
    const rgb = getColorPickerInputCommit({
      text: 'rgb(255 0 0)',
      color: current,
      colorSpace: 'hsv',
    })
    expect(rgb.type === 'color' && rgb.color.alpha).toBe(1)
  })

  it('keeps the hue when the text is black', () => {
    const commit = getColorPickerInputCommit({ text: '#000', color: current, colorSpace: 'hsv' })
    expect(commit.type === 'color' && commit.color.coords).toEqual([210, 66.67, 0])
  })

  it('takes an eyedropper pick with the current alpha', () => {
    const color = getColorPickerEyeDropperColor({
      sRGBHex: '#ff0000',
      color: current,
      colorSpace: 'hsv',
    })
    expect(color).toEqual({ space: 'hsv', coords: [0, 100, 100], alpha: 0.5 })
    expect(
      getColorPickerEyeDropperColor({ sRGBHex: '#ff0000', color: null, colorSpace: 'hsv' })?.alpha,
    ).toBe(1)
    expect(getColorPickerEyeDropperColor({ sRGBHex: 'x', color: current, colorSpace: 'hsv' })).toBe(
      null,
    )
  })

  it('creates change details with the color, the channel and the reason', () => {
    const details = createColorPickerChangeDetails(REASONS.eyeDropper, {
      color: current,
      channel: 'hue',
    })
    expect(details.reason).toBe('eye-dropper')
    expect(details.color).toBe(current)
    expect(details.channel).toBe('hue')
    expect(details.isCanceled).toBe(false)
    details.cancel()
    expect(details.isCanceled).toBe(true)
    expect(createColorPickerChangeDetails(REASONS.inputClear, { color: null }).channel).toBe(
      undefined,
    )
  })
})

describe('Area', () => {
  it('defaults the channels per space', () => {
    expect(getColorAreaChannels('hsv')).toEqual({ xChannel: 'saturation', yChannel: 'brightness' })
    expect(getColorAreaChannels('hsl')).toEqual({ xChannel: 'saturation', yChannel: 'lightness' })
    expect(getColorAreaChannels('oklch')).toEqual({ xChannel: 'chroma', yChannel: 'lightness' })
    expect(getColorAreaChannels('hsv', 'hue', 'saturation')).toEqual({
      xChannel: 'hue',
      yChannel: 'saturation',
    })
  })

  it('places the thumb from the values, y from the top', () => {
    const area = getColorAreaState(withColor([210, 25, 60]))
    expect(area.thumbPosition).toEqual({ left: '25%', top: '40%' })
    expect(area.x).toMatchObject({ channel: 'saturation', value: 25, percent: 25 })
    expect(area.y).toMatchObject({ channel: 'brightness', value: 60, percent: 60 })
    expect(area.hueColor).toBe('rgb(0 128 255)')
    expect(area.background).toContain('rgb(0 128 255)')
  })

  it('mirrors the thumb in RTL and rounds float noise off its place', () => {
    expect(getColorAreaState(withColor([210, 25, 60]), { rtl: true }).thumbPosition).toEqual({
      left: '75%',
      top: '40%',
    })
    expect(getColorAreaState(withColor([210, 25, 81.00000000000001])).thumbPosition.top).toBe('19%')
  })

  it('takes the part steps', () => {
    const area = getColorAreaState(withColor([210, 25, 60]), { xStep: 5, yLargeStep: 20 })
    expect(area.x.range).toEqual({ min: 0, max: 100, step: 5, largeStep: 10 })
    expect(area.y.range).toEqual({ min: 0, max: 100, step: 1, largeStep: 20 })
  })

  it.each([
    { name: 'ArrowRight', result: { axis: 'x', channel: 'saturation', value: 51 } },
    { name: 'ArrowLeft', result: { axis: 'x', channel: 'saturation', value: 49 } },
    { name: 'ArrowUp', result: { axis: 'y', channel: 'brightness', value: 61 } },
    { name: 'ArrowDown', result: { axis: 'y', channel: 'brightness', value: 59 } },
    { name: 'PageUp', result: { axis: 'y', channel: 'brightness', value: 70 } },
    { name: 'PageDown', result: { axis: 'y', channel: 'brightness', value: 50 } },
    { name: 'Home', result: { axis: 'x', channel: 'saturation', value: 0 } },
    { name: 'End', result: { axis: 'x', channel: 'saturation', value: 100 } },
  ])('moves $name on its axis', ({ name, result }) => {
    expect(areaKey(name, [210, 50, 60])).toEqual(result)
  })

  it('takes the large step with Shift', () => {
    expect(areaKey('ArrowRight', [210, 50, 60], { shiftKey: true })?.value).toBe(60)
    expect(areaKey('ArrowDown', [210, 50, 60], { shiftKey: true })?.value).toBe(50)
  })

  it('mirrors Left and Right in RTL but not Up and Down', () => {
    expect(areaKey('ArrowRight', [210, 50, 60], { rtl: true })?.value).toBe(49)
    expect(areaKey('ArrowLeft', [210, 50, 60], { rtl: true })?.value).toBe(51)
    expect(areaKey('ArrowUp', [210, 50, 60], { rtl: true })?.value).toBe(61)
  })

  it.each([
    { name: 'ArrowRight', coords: [0, 100, 50], value: 100 },
    { name: 'ArrowLeft', coords: [0, 0, 50], value: 0 },
    { name: 'ArrowUp', coords: [0, 50, 100], value: 100 },
    { name: 'ArrowDown', coords: [0, 50, 0], value: 0 },
    { name: 'PageUp', coords: [0, 50, 95], value: 100 },
    { name: 'PageDown', coords: [0, 50, 5], value: 0 },
  ] as { name: string; coords: [number, number, number]; value: number }[])(
    'stops $name at the end of its axis',
    ({ name, coords, value }) => {
      expect(areaKey(name, coords)?.value).toBe(value)
    },
  )

  it('ignores other keys', () => {
    expect(areaKey('Enter', [0, 50, 50])).toBe(null)
    expect(areaKey('a', [0, 50, 50])).toBe(null)
  })

  it('sets both channels from a point, mirrored in RTL', () => {
    const area = getColorAreaState(withColor([210, 50, 50]))
    expect(
      getColorAreaValueAtPointer(area, { rtl: false, rect: RECT, finger: { x: 50, y: 25 } }),
    ).toEqual({
      x: 25,
      y: 75,
    })
    expect(
      getColorAreaValueAtPointer(area, { rtl: true, rect: RECT, finger: { x: 50, y: 25 } }),
    ).toEqual({
      x: 75,
      y: 75,
    })
  })

  it('clamps a point outside and keeps a pressed thumb offset', () => {
    const area = getColorAreaState(withColor([210, 50, 50]))
    expect(
      getColorAreaValueAtPointer(area, { rtl: false, rect: RECT, finger: { x: -10, y: 150 } }),
    ).toEqual({
      x: 0,
      y: 0,
    })
    expect(
      getColorAreaValueAtPointer(area, {
        rtl: false,
        rect: RECT,
        finger: { x: 50, y: 25 },
        thumbCenterOffset: { x: 10, y: 5 },
      }),
    ).toEqual({ x: 20, y: 80 })
  })

  it('moves the pointer in fine steps unless a step is given', () => {
    const area = getColorAreaState(withColor([210, 50, 50]))
    const fine = getColorAreaValueAtPointer(area, {
      rtl: false,
      rect: RECT,
      finger: { x: 33.3, y: 0 },
    })
    expect(fine.x).toBe(16.65)
    const coarse = getColorAreaValueAtPointer(
      area,
      { rtl: false, rect: RECT, finger: { x: 33.3, y: 0 } },
      { xStep: 5 },
    )
    expect(coarse.x).toBe(15)
    expect(getColorPointerStep({ min: 0, max: 360, step: 1, largeStep: 15 })).toBe(0.036)
  })

  it('sets the working color from the area values', () => {
    const m = withColor([210, 50, 50])
    const area = getColorAreaState(m)
    expect(setColorAreaValue(m, area, { x: 10, y: 0 }).coords).toEqual([210, 10, 0])
  })

  it('names both channels and the color on focus, the changed one after a key', () => {
    const m = model()
    const area = getColorAreaState(m)
    expect(getColorAreaValueText(m, area)).toBe('Saturation: 67%, Brightness: 60%, dark blue')
    expect(getColorAreaValueText(m, area, 'y')).toBe('Brightness: 60%, dark blue')
    expect(getColorAreaValueText(m, area, 'x')).toBe('Saturation: 67%, dark blue')
  })

  it('uses getColorName in the value text', () => {
    const m = model({ getColorName: () => 'Brand blue' })
    expect(getColorAreaValueText(m, getColorAreaState(m), 'x')).toBe('Saturation: 67%, Brand blue')
  })
})

describe('channel sliders', () => {
  it('reads a channel with its range and position', () => {
    const state = getColorChannelState(withColor([90, 50, 50]), 'hue')
    expect(state).toEqual({
      channel: 'hue',
      value: 90,
      range: { min: 0, max: 360, step: 1, largeStep: 15 },
      percent: 25,
    })
    expect(getColorChannelStepRange('alpha', { step: 0.05 })).toEqual({
      min: 0,
      max: 1,
      step: 0.05,
      largeStep: 0.1,
    })
  })

  it('stops the hue at 360 instead of wrapping to 0', () => {
    expect(hueKey('ArrowRight', 359)).toBe(360)
    expect(hueKey('ArrowRight', 360)).toBe(360)
    expect(hueKey('End', 10)).toBe(360)
    expect(hueKey('PageUp', 350)).toBe(360)
  })

  it('stops at 0 at the start and mirrors in RTL', () => {
    expect(hueKey('ArrowLeft', 0)).toBe(0)
    expect(hueKey('Home', 100)).toBe(0)
    expect(hueKey('ArrowRight', 100, true)).toBe(99)
    expect(hueKey('Tab', 100)).toBe(null)
  })

  it('steps alpha by hundredths', () => {
    const range = getColorChannelStepRange('alpha')
    expect(
      getColorChannelKeyDownValue({
        key: 'ArrowUp',
        shiftKey: false,
        rtl: false,
        value: 0.5,
        range,
      }),
    ).toBe(0.51)
    expect(
      getColorChannelKeyDownValue({
        key: 'ArrowUp',
        shiftKey: true,
        rtl: false,
        value: 0.95,
        range,
      }),
    ).toBe(1)
  })

  it('reads the value under a pointer, vertical from the bottom', () => {
    const range = getColorChannelStepRange('hue')
    const metrics = {
      vertical: false,
      rtl: false,
      rect: { width: 360, height: 20, bottom: 20, left: 0, right: 360 },
      controlOffset: { start: 0, end: 0 },
      insetThumbOffset: 0,
      thumbCenterOffset: 0,
      finger: { x: 180.5, y: 10 },
    }
    expect(getColorChannelValueAtPointer(metrics, range)).toBe(180.504)
    expect(getColorChannelValueAtPointer(metrics, range, 1)).toBe(181)
    expect(
      getColorChannelValueAtPointer(
        {
          ...metrics,
          vertical: true,
          rect: { width: 20, height: 360, bottom: 360, left: 0, right: 20 },
          finger: { x: 0, y: 90 },
        },
        range,
        1,
      ),
    ).toBe(270)
  })

  it('names the value and the color; alpha by its percentage alone', () => {
    const m = model()
    expect(getColorChannelValueText(m, 'hue')).toBe('210°, dark blue')
    expect(getColorChannelValueText(m, 'red')).toBe('51, dark blue')
    expect(getColorChannelValueText(model({ value: '#33669980' }), 'alpha')).toBe('50%')
  })
})

describe('Wheel', () => {
  const center = { x: 50, y: 50 }

  it.each([
    { finger: { x: 50, y: 0 }, hue: 0 },
    { finger: { x: 100, y: 50 }, hue: 90 },
    { finger: { x: 50, y: 100 }, hue: 180 },
    { finger: { x: 0, y: 50 }, hue: 270 },
    { finger: { x: 100, y: 0 }, hue: 45 },
  ])('reads hue $hue from the angle, 0° at the top, clockwise', ({ finger, hue }) => {
    expect(getColorWheelValueAtPointer({ center, finger })).toBeCloseTo(hue, 9)
  })

  it('subtracts the thumb offset and rounds to the step', () => {
    expect(
      getColorWheelValueAtPointer({ center, finger: { x: 50, y: 0 }, angleOffset: 10 }),
    ).toBeCloseTo(350, 9)
    expect(getColorWheelValueAtPointer({ center, finger: { x: 60, y: 0 }, step: 1 })).toBe(11)
  })

  it('places the thumb around the center and sets the angle', () => {
    expect(getColorWheelThumbPosition(0)).toEqual({ left: '50%', top: '0%' })
    expect(getColorWheelThumbPosition(90)).toEqual({ left: '100%', top: '50%' })
    expect(getColorWheelThumbPosition(180, 40)).toEqual({ left: '50%', top: '90%' })
    expect(getColorWheelAngle(withColor([123.5, 50, 50]))).toBe('123.5deg')
  })
})

describe('roundColorChannelValue', () => {
  it('rounds to the decimals of the step', () => {
    const percent = { min: 0, max: 100, step: 1, largeStep: 10 }
    expect(roundColorChannelValue(80.00000000000001, percent)).toBe(80)
    expect(roundColorChannelValue(90.19607843137256, percent)).toBe(90)
    expect(roundColorChannelValue(66.666666, percent)).toBe(67)
    expect(roundColorChannelValue(0.50196, { min: 0, max: 1, step: 0.01, largeStep: 0.1 })).toBe(
      0.5,
    )
    expect(
      roundColorChannelValue(0.1234567, { min: 0, max: 0.4, step: 0.001, largeStep: 0.04 }),
    ).toBe(0.123)
    expect(roundColorChannelValue(-0.0000001, { min: 0, max: 1, step: 0.01, largeStep: 0.1 })).toBe(
      0,
    )
    expect(roundColorChannelValue(12.34, { min: 0, max: 100, step: 1e-7, largeStep: 1 })).toBe(
      12.34,
    )
  })
})
