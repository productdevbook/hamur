import {
  DEFAULT_COLOR_NAME_LABELS,
  formatColor,
  getColorAreaBackground,
  getColorChannelRange,
  getColorChannelValue,
  getColorCss,
  getColorNameWithTransparency,
  getDefaultWorkingColor,
  getDisplayColor,
  getHueColor,
  isColorInGamut,
  parseColor,
  setColorChannelValue,
  toWorkingColor,
} from './color'
import type {
  Color,
  ColorChannel,
  ColorChannelRange,
  ColorFormat,
  ColorGamut,
  ColorNameLabels,
  WorkingColor,
  WorkingColorSpace,
} from './color'
import { createChangeEventDetails, REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { formatPaginationLabel } from './pagination'
import { clampValue, formatNumber } from './range'
import { getSliderKeyDownValue, getSliderValueAtPointer, roundValueToStep } from './slider'
import type { SliderPointerMetrics } from './slider'

/**
 * The pure decisions of ColorPicker: the labels, the model each adapter builds per render, the
 * Area's and the Wheel's positions, the value under a pointer, the keys, the value texts and the
 * change details. The color itself (parsing, conversion, the working color) is in `color.ts`.
 */

export type ColorPickerChangeReason =
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.inputBlur
  | typeof REASONS.inputPaste
  | typeof REASONS.inputClear
  | typeof REASONS.itemPress
  | typeof REASONS.eyeDropper
  | typeof REASONS.none

export interface ColorPickerChangeEventDetails extends ChangeEventDetails<ColorPickerChangeReason> {
  /** The working color after the change; `null` when the value was cleared. */
  color: WorkingColor | null
  /** The channel that changed, when one did. */
  channel: ColorChannel | undefined
}

export function createColorPickerChangeDetails(
  reason: ColorPickerChangeReason,
  options: {
    color: WorkingColor | null
    channel?: ColorChannel | undefined
    event?: Event | undefined
    trigger?: Element | undefined
  },
): ColorPickerChangeEventDetails {
  return createChangeEventDetails(reason, options.event, options.trigger, {
    color: options.color,
    channel: options.channel,
  }) as ColorPickerChangeEventDetails
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/**
 * The texts of ColorPicker. Templates replace `{channel}`, `{value}`, `{color}`, `{label}` and
 * `{trigger}`; the color name words and templates are `ColorNameLabels`'.
 */
export interface ColorPickerLabels extends ColorNameLabels {
  hue: string
  saturation: string
  brightness: string
  lightness: string
  chroma: string
  red: string
  green: string
  blue: string
  alpha: string
  /** The `aria-roledescription` of the Area's two inputs. */
  areaRoleDescription: string
  /** One channel in a value text: "Saturation: 67%". */
  channelValue: string
  /** A value followed by the color's name: "210°, dark blue". */
  valueWithColor: string
  /** The name of an Area input with the picker's label: "Background, Saturation". */
  channelLabel: string
  /** The name of Swatch, Value and the Trigger while the value is `null`. */
  noColor: string
  /** The name of the Trigger. */
  trigger: string
  /** The name of the Trigger with the color's name: "Choose color, dark blue". */
  triggerWithColor: string
  eyeDropper: string
  /** The name of Input. */
  input: string
}

export const DEFAULT_COLOR_PICKER_LABELS: ColorPickerLabels = {
  ...DEFAULT_COLOR_NAME_LABELS,
  hue: 'Hue',
  saturation: 'Saturation',
  brightness: 'Brightness',
  lightness: 'Lightness',
  chroma: 'Chroma',
  red: 'Red',
  green: 'Green',
  blue: 'Blue',
  alpha: 'Alpha',
  areaRoleDescription: '2D slider',
  channelValue: '{channel}: {value}',
  valueWithColor: '{value}, {color}',
  channelLabel: '{label}, {channel}',
  noColor: 'No color',
  trigger: 'Choose color',
  triggerWithColor: '{trigger}, {color}',
  eyeDropper: 'Pick a color from the screen',
  input: 'Color',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getColorPickerLabels(
  labels: Partial<ColorPickerLabels> | undefined,
): ColorPickerLabels {
  const result = { ...DEFAULT_COLOR_PICKER_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof ColorPickerLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces each `{name}` of the template; an unknown name stays as written. */
export function formatColorPickerLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/**
 * The `Intl.NumberFormat` options of a channel's number: hue in degrees, saturation, brightness
 * and lightness as percent units, alpha as a percentage of 1, chroma to three decimals, red,
 * green and blue as integers.
 */
export function getColorChannelFormatOptions(channel: ColorChannel): Intl.NumberFormatOptions {
  switch (channel) {
    case 'hue':
      return { style: 'unit', unit: 'degree', unitDisplay: 'narrow', maximumFractionDigits: 0 }
    case 'saturation':
    case 'brightness':
    case 'lightness':
      return { style: 'unit', unit: 'percent', maximumFractionDigits: 0 }
    case 'alpha':
      return { style: 'percent', maximumFractionDigits: 0 }
    case 'chroma':
      return { maximumFractionDigits: 3 }
    default:
      return { maximumFractionDigits: 0 }
  }
}

/** A channel's value as text, formatted with `locale`: "210°", "67%", "0.123", "51". */
export function formatColorChannelValue(
  value: number,
  channel: ColorChannel,
  locale?: Intl.LocalesArgument,
) {
  return formatNumber(value, locale, getColorChannelFormatOptions(channel))
}

// ---------------------------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------------------------

export interface ColorPickerInput {
  /** The value the application or the state holds. */
  value: string | null | undefined
  /**
   * The working color the adapter keeps (from `reconcileWorkingColor`); when missing or in
   * another space, the value is parsed.
   */
  color?: WorkingColor | null | undefined
  format: ColorFormat
  colorSpace: WorkingColorSpace
  gamut: ColorGamut
  disabled: boolean
  readOnly: boolean
  required: boolean
  labels?: Partial<ColorPickerLabels> | undefined
  locale?: Intl.LocalesArgument | undefined
  /** Replaces the generated color name everywhere. */
  getColorName?: ((color: Color) => string) | undefined
}

export interface ColorPickerModel {
  /** The value as given; `null` for no color or a value that does not parse. */
  value: string | null
  /** Whether there is no color: the controls show opaque black. */
  empty: boolean
  /** The working color, unrounded; opaque black while empty. */
  color: WorkingColor
  /** The working color as shown: mapped into `gamut` in `oklch`. */
  displayColor: WorkingColor
  /** Whether the working color lies outside `gamut` (only `oklch` can). */
  outOfGamut: boolean
  format: ColorFormat
  colorSpace: WorkingColorSpace
  gamut: ColorGamut
  /** `--color`: the shown color as CSS. */
  css: string
  /** `--color-opaque`: the shown color at alpha 1. */
  cssOpaque: string
  /** The color's name ("dark blue", or `getColorName`'s); `labels.noColor` while empty. */
  description: string
  disabled: boolean
  readOnly: boolean
  required: boolean
  labels: ColorPickerLabels
  locale: Intl.LocalesArgument | undefined
  getColorName: ((color: Color) => string) | undefined
}

/** The name of a color: `getColorName`'s when given, else the generated one. */
export function getColorPickerColorName(
  color: Color,
  options: {
    labels: ColorPickerLabels
    locale?: Intl.LocalesArgument | undefined
    getColorName?: ((color: Color) => string) | undefined
  },
) {
  return getColorNameWithTransparency(color, options)
}

export function getColorPickerModel(input: ColorPickerInput): ColorPickerModel {
  const space = input.colorSpace
  const labels = getColorPickerLabels(input.labels)
  let color: WorkingColor | null = input.color && input.color.space === space ? input.color : null
  if (!color && input.value != null) {
    const parsed = parseColor(input.value)
    color = parsed ? toWorkingColor(parsed, space) : null
  }
  const empty = color == null
  const working = color ?? getDefaultWorkingColor(space)
  const displayColor = getDisplayColor(working, input.gamut)
  const opaque: WorkingColor = { ...displayColor, alpha: 1 }
  return {
    value: empty ? null : (input.value ?? null),
    empty,
    color: working,
    displayColor,
    outOfGamut: space === 'oklch' && !isColorInGamut(working, input.gamut),
    format: input.format,
    colorSpace: space,
    gamut: input.gamut,
    css: getColorCss(displayColor, input.gamut),
    cssOpaque: getColorCss(opaque, input.gamut),
    description: empty
      ? labels.noColor
      : getColorPickerColorName(displayColor, {
          labels,
          locale: input.locale,
          getColorName: input.getColorName,
        }),
    disabled: input.disabled,
    readOnly: input.readOnly,
    required: input.required,
    labels,
    locale: input.locale,
    getColorName: input.getColorName,
  }
}

/**
 * The string a working color emits in `format` (mapped into `gamut` where the format needs it);
 * `null` for no color.
 */
export function getColorPickerValue(
  color: WorkingColor | null,
  format: ColorFormat,
  gamut: ColorGamut = 'srgb',
): string | null {
  return color ? formatColor(color, format, { gamut }) : null
}

/** The string the hidden input submits: the value, `''` for no color. */
export function getColorPickerFormValue(value: string | null | undefined) {
  return value ?? ''
}

/** The text Input shows when it is not being edited: the value in `format`, `''` when empty. */
export function getColorPickerInputText(model: ColorPickerModel, format?: ColorFormat) {
  return model.empty ? '' : formatColor(model.color, format ?? model.format, { gamut: model.gamut })
}

/** The name of the Trigger: "Choose color, dark blue", or "Choose color, No color" when empty. */
export function getColorPickerTriggerLabel(model: ColorPickerModel) {
  return formatColorPickerLabel(model.labels.triggerWithColor, {
    trigger: model.labels.trigger,
    color: model.description,
  })
}

/** A channel's name from the labels. */
export function getColorChannelLabel(labels: ColorPickerLabels, channel: ColorChannel) {
  return labels[channel]
}

/** The name of an Area input: the channel, after the picker's label when there is one. */
export function getColorPickerChannelLabel(
  model: ColorPickerModel,
  channel: ColorChannel,
  label?: string | null,
) {
  const name = model.labels[channel]
  return label ? formatColorPickerLabel(model.labels.channelLabel, { label, channel: name }) : name
}

// ---------------------------------------------------------------------------------------------
// Commits
// ---------------------------------------------------------------------------------------------

export type ColorPickerInputCommit =
  | { type: 'clear' }
  | { type: 'invalid' }
  | { type: 'color'; color: WorkingColor }

/**
 * What committing Input's text gives: `clear` for empty text, `invalid` for text that does not
 * parse, else the color in the working space keeping the current hue where the text's is
 * powerless. Hex without alpha digits keeps the current alpha.
 */
export function getColorPickerInputCommit(options: {
  text: string
  color: WorkingColor | null
  colorSpace: WorkingColorSpace
}): ColorPickerInputCommit {
  const text = options.text.trim()
  if (text === '') {
    return { type: 'clear' }
  }
  const parsed = parseColor(text)
  if (!parsed) {
    return { type: 'invalid' }
  }
  const color = toWorkingColor(parsed, options.colorSpace, options.color)
  if (options.color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text)) {
    color.alpha = options.color.alpha
  }
  return { type: 'color', color }
}

/**
 * The color an eyedropper pick gives: the `sRGBHex` result in the working space with the current
 * alpha (the result has none); `null` when the result does not parse.
 */
export function getColorPickerEyeDropperColor(options: {
  sRGBHex: string
  color: WorkingColor | null
  colorSpace: WorkingColorSpace
}): WorkingColor | null {
  const parsed = parseColor(options.sRGBHex)
  if (!parsed) {
    return null
  }
  const color = toWorkingColor(parsed, options.colorSpace, options.color)
  color.alpha = options.color ? options.color.alpha : 1
  return color
}

// ---------------------------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------------------------

export interface ColorChannelStepOptions {
  step?: number | undefined
  largeStep?: number | undefined
}

/** The channel's range with the part's `step` and `largeStep` where given. */
export function getColorChannelStepRange(
  channel: ColorChannel,
  options: ColorChannelStepOptions = {},
): ColorChannelRange {
  const range = getColorChannelRange(channel)
  return {
    ...range,
    step: options.step ?? range.step,
    largeStep: options.largeStep ?? range.largeStep,
  }
}

// The pointer moves in ten thousandths of the range, so a large area does not jitter.
const POINTER_RESOLUTION = 10000

/** The step a pointer moves in: the part's `step` when given, else a fine fraction of the range. */
export function getColorPointerStep(range: ColorChannelRange, step?: number) {
  return step ?? (range.max - range.min) / POINTER_RESOLUTION
}

export interface ColorChannelState {
  channel: ColorChannel
  /** The channel's value, unrounded. */
  value: number
  range: ColorChannelRange
  /** The value's position from 0 to 100. */
  percent: number
}

export function getColorChannelState(
  model: ColorPickerModel,
  channel: ColorChannel,
  options: ColorChannelStepOptions = {},
): ColorChannelState {
  const range = getColorChannelStepRange(channel, options)
  const value = clampValue(getColorChannelValue(model.color, channel), range.min, range.max)
  return { channel, value, range, percent: toPercent(value, range) }
}

function toPercent(value: number, range: ColorChannelRange) {
  return range.max === range.min ? 0 : ((value - range.min) * 100) / (range.max - range.min)
}

function stepDecimals(step: number) {
  const text = String(step)
  const exponent = /e-(\d+)$/.exec(text)
  if (exponent) {
    return Number(exponent[1])
  }
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : text.length - dot - 1
}

/**
 * A channel's value as a range input states it (`aria-valuenow`, `value`): rounded to the decimals
 * of the keyboard step, so `#73ace6`'s brightness of 90.196 is stated as 90 and float noise never
 * shows. The working color keeps the unrounded value.
 */
export function roundColorChannelValue(value: number, range: ColorChannelRange) {
  const factor = 10 ** stepDecimals(range.step)
  const rounded = Math.round(value * factor) / factor
  return rounded === 0 ? 0 : rounded
}

/**
 * The value a key gives a channel slider (upstream Slider's keys: arrows by `step`, Shift and
 * Page Up/Down by `largeStep`, Home and End to the ends, horizontal arrows mirrored in RTL), or
 * `null` when the key does nothing. Hue stops at 360 instead of wrapping.
 */
export function getColorChannelKeyDownValue(options: {
  key: string
  shiftKey: boolean
  rtl: boolean
  value: number
  range: ColorChannelRange
}): number | null {
  const { range, value } = options
  return getSliderKeyDownValue({
    key: options.key,
    shiftKey: options.shiftKey,
    rtl: options.rtl,
    thumbValue: value,
    index: 0,
    values: [value],
    min: range.min,
    max: range.max,
    step: range.step,
    largeStep: range.largeStep,
    minStepsBetweenValues: 0,
  })
}

/** The value under a pointer on a channel slider, in the fine pointer step unless `step`. */
export function getColorChannelValueAtPointer(
  metrics: SliderPointerMetrics,
  range: ColorChannelRange,
  step?: number,
) {
  return getSliderValueAtPointer(metrics, range.min, range.max, getColorPointerStep(range, step))
}

/** The value text of a channel slider: "210°, dark blue"; alpha alone: "50%". */
export function getColorChannelValueText(model: ColorPickerModel, channel: ColorChannel) {
  const value = formatColorChannelValue(
    getColorChannelValue(model.color, channel),
    channel,
    model.locale,
  )
  if (channel === 'alpha') {
    return value
  }
  return formatColorPickerLabel(model.labels.valueWithColor, { value, color: model.description })
}

/** The working color with `channel` set, for a slider, wheel or ChannelInput change. */
export function setColorPickerChannel(
  model: ColorPickerModel,
  channel: ColorChannel,
  value: number,
) {
  return setColorChannelValue(model.color, channel, value)
}

// ---------------------------------------------------------------------------------------------
// Area
// ---------------------------------------------------------------------------------------------

const DEFAULT_AREA_CHANNELS: Record<WorkingColorSpace, [ColorChannel, ColorChannel]> = {
  hsv: ['saturation', 'brightness'],
  hsl: ['saturation', 'lightness'],
  oklch: ['chroma', 'lightness'],
}

/** The Area's channels: the given ones, else the space's defaults. */
export function getColorAreaChannels(
  space: WorkingColorSpace,
  xChannel?: ColorChannel,
  yChannel?: ColorChannel,
): { xChannel: ColorChannel; yChannel: ColorChannel } {
  const [x, y] = DEFAULT_AREA_CHANNELS[space]
  return { xChannel: xChannel ?? x, yChannel: yChannel ?? y }
}

export interface ColorAreaOptions {
  xChannel?: ColorChannel | undefined
  yChannel?: ColorChannel | undefined
  xStep?: number | undefined
  yStep?: number | undefined
  xLargeStep?: number | undefined
  yLargeStep?: number | undefined
  rtl?: boolean | undefined
}

export interface ColorAreaState {
  x: ColorChannelState
  y: ColorChannelState
  /** The thumb's place in percent: `left` (x from the right in RTL) and `top` (y from the top). */
  thumbPosition: { left: string; top: string }
  /** `--area-background`. */
  background: string
  /** `--hue-color`. */
  hueColor: string
}

export function getColorAreaState(
  model: ColorPickerModel,
  options: ColorAreaOptions = {},
): ColorAreaState {
  const { xChannel, yChannel } = getColorAreaChannels(
    model.colorSpace,
    options.xChannel,
    options.yChannel,
  )
  const x = getColorChannelState(model, xChannel, {
    step: options.xStep,
    largeStep: options.xLargeStep,
  })
  const y = getColorChannelState(model, yChannel, {
    step: options.yStep,
    largeStep: options.yLargeStep,
  })
  return {
    x,
    y,
    thumbPosition: {
      left: `${roundPercent(options.rtl ? 100 - x.percent : x.percent)}%`,
      top: `${roundPercent(100 - y.percent)}%`,
    },
    background: getColorAreaBackground(model.color, xChannel, yChannel, {
      gamut: model.gamut,
      rtl: options.rtl,
    }),
    hueColor: getHueColor(model.color, model.gamut),
  }
}

export interface ColorAreaKeyDownResult {
  axis: 'x' | 'y'
  channel: ColorChannel
  value: number
}

/**
 * The change a key makes on the Area, or `null`: Left and Right change x (mirrored in RTL), Home
 * and End set x to its min and max; Up and Down change y (Up raises it), Page Up and Page Down by
 * y's large step; Shift with an arrow takes the large step. `axis` is the input to focus.
 */
export function getColorAreaKeyDownValue(options: {
  key: string
  shiftKey: boolean
  rtl: boolean
  area: ColorAreaState
}): ColorAreaKeyDownResult | null {
  const { key, area } = options
  let axis: 'x' | 'y'
  if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') {
    axis = 'x'
  } else if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'PageUp' || key === 'PageDown') {
    axis = 'y'
  } else {
    return null
  }
  const state = area[axis]
  const value = getColorChannelKeyDownValue({
    key,
    shiftKey: options.shiftKey,
    rtl: axis === 'x' && options.rtl,
    value: state.value,
    range: state.range,
  })
  return value === null ? null : { axis, channel: state.channel, value }
}

export interface ColorAreaPointerMetrics {
  rtl: boolean
  /** The Area's bounding rect. */
  rect: { left: number; right: number; top: number; bottom: number; width: number; height: number }
  finger: { x: number; y: number }
  /** The px distance from a pressed thumb's center, so the press does not move it. */
  thumbCenterOffset?: { x: number; y: number } | undefined
}

/** Both channels' values under a pointer on the Area, in the fine pointer step unless the part's. */
export function getColorAreaValueAtPointer(
  area: ColorAreaState,
  metrics: ColorAreaPointerMetrics,
  steps: { xStep?: number | undefined; yStep?: number | undefined } = {},
) {
  const offset = metrics.thumbCenterOffset ?? { x: 0, y: 0 }
  const common = {
    rect: metrics.rect,
    controlOffset: { start: 0, end: 0 },
    insetThumbOffset: 0,
    finger: metrics.finger,
  }
  return {
    x: getColorChannelValueAtPointer(
      { ...common, vertical: false, rtl: metrics.rtl, thumbCenterOffset: offset.x },
      area.x.range,
      steps.xStep,
    ),
    y: getColorChannelValueAtPointer(
      { ...common, vertical: true, rtl: false, thumbCenterOffset: offset.y },
      area.y.range,
      steps.yStep,
    ),
  }
}

/** The working color with the Area's channels set. */
export function setColorAreaValue(
  model: ColorPickerModel,
  area: ColorAreaState,
  values: { x?: number | undefined; y?: number | undefined },
) {
  let color = model.color
  if (values.x !== undefined) {
    color = setColorChannelValue(color, area.x.channel, values.x)
  }
  if (values.y !== undefined) {
    color = setColorChannelValue(color, area.y.channel, values.y)
  }
  return color
}

/**
 * The value text of an Area input. With `changed`, the channel a key just moved: "Saturation:
 * 67%, dark blue"; without (on focus), both channels: "Saturation: 67%, Brightness: 60%, dark
 * blue".
 */
export function getColorAreaValueText(
  model: ColorPickerModel,
  area: ColorAreaState,
  changed?: 'x' | 'y' | null,
) {
  const describe = (state: ColorChannelState) =>
    formatColorPickerLabel(model.labels.channelValue, {
      channel: model.labels[state.channel],
      value: formatColorChannelValue(state.value, state.channel, model.locale),
    })
  const value = changed ? describe(area[changed]) : `${describe(area.x)}, ${describe(area.y)}`
  return formatColorPickerLabel(model.labels.valueWithColor, { value, color: model.description })
}

// ---------------------------------------------------------------------------------------------
// Wheel
// ---------------------------------------------------------------------------------------------

/**
 * The hue under a pointer on the Wheel: the angle from the center, 0° at the top, clockwise,
 * not mirrored in RTL; `angleOffset` (degrees) keeps a pressed thumb from jumping. Rounded to
 * `step` when given.
 */
export function getColorWheelValueAtPointer(options: {
  center: { x: number; y: number }
  finger: { x: number; y: number }
  angleOffset?: number | undefined
  step?: number | undefined
}) {
  const dx = options.finger.x - options.center.x
  const dy = options.finger.y - options.center.y
  let angle = (Math.atan2(dx, -dy) * 180) / Math.PI - (options.angleOffset ?? 0)
  angle = ((angle % 360) + 360) % 360
  if (options.step) {
    angle = roundValueToStep(angle, options.step, 0)
  }
  return angle
}

function roundPercent(value: number) {
  const rounded = Math.round(value * 10000) / 10000
  return rounded === 0 ? 0 : rounded
}

/** The thumb's place on a circle of `radius` percent around the center, for `hue`. */
export function getColorWheelThumbPosition(hue: number, radius = 50) {
  const radians = (hue * Math.PI) / 180
  return {
    left: `${roundPercent(50 + radius * Math.sin(radians))}%`,
    top: `${roundPercent(50 - radius * Math.cos(radians))}%`,
  }
}

/** `--wheel-angle`: the hue in degrees. */
export function getColorWheelAngle(model: ColorPickerModel) {
  return `${getColorChannelValue(model.color, 'hue')}deg`
}
