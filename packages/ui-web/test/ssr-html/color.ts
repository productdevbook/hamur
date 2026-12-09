import {
  formatAngleSliderValue,
  getColorChannelFormatOptions,
  getColorChannelState,
  getColorPickerInputText,
  getRangeLocale,
  getRatingValueText,
} from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  angleSliderPrimitive,
  angleSliderTags,
  getAngleSliderValue,
} from '@hamur/ui-dom/angle-slider'
import type { AngleSliderOptions, AngleSliderView } from '@hamur/ui-dom/angle-slider'
import { colorSwatchPrimitive, colorSwatchTags } from '@hamur/ui-dom/color-swatch'
import {
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
} from '@hamur/ui-dom/color-swatch-picker'
import { ratingModel, ratingPrimitive, ratingTags } from '@hamur/ui-dom/rating'
import type { RatingView } from '@hamur/ui-dom/rating'
import { ratingDisplayPrimitive, ratingDisplayTags } from '@hamur/ui-dom/rating-display'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import {
  colorPickerAreaPrimitive,
  colorPickerChannelSliderPrimitive,
  colorPickerInputPrimitive,
  colorPickerPrimitive,
  colorPickerWheelPrimitive,
  getColorPickerModelOf,
  getColorPickerTriggerProps,
} from '@hamur/ui-dom/color-picker'
import type { ColorPickerOptions, ColorPickerView } from '@hamur/ui-dom/color-picker'
import { numberFieldPrimitive } from '@hamur/ui-dom/number-field'
import { popoverPrimitive } from '@hamur/ui-dom/popover'
import '../../src/color-picker/index'
import '../../src/rating/index'
import '../../src/rating-display/index'
import '../../src/angle-slider/index'
import '../../src/color-swatch/index'
import '../../src/color-swatch-picker/index'

type Props = Record<string, unknown>

/** A label is the author's attribute, which the part also writes: the five's form keeps it. */
const LABELS = ['aria-label', 'aria-labelledby']

/** The common shape: the root's own attributes and properties, the parts placed by `tree`. */
function builder(
  target: Primitive,
  tags: Record<string, string>,
  tree: (
    props: Props,
    at: ReturnType<typeof partOf>,
    root: (inner: string, own: string) => string,
    instance: ReturnType<typeof serverInstance>,
  ) => string,
  {
    options = (props: Props) => props,
    authored = [] as string[],
    unauthored = [] as string[],
  }: { options?: (props: Props) => Props; authored?: string[]; unauthored?: string[] } = {},
): WebBuilder {
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target), ...authored].filter(
      (name) => !LABELS.includes(name) && !unauthored.includes(name),
    ),
    properties: (props) => ({
      [names('root')]: authoredOf(target, without(options(props), 'picker', 'pickerActions'))
        .properties,
    }),
    markup(props) {
      const own = options(props)
      const instance = serverInstance(target, own)
      const root = (inner: string, extra: string) =>
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          inner,
          [extra, authoredOf(target, own).attributes].filter(Boolean).join(' '),
        )
      const html = tree(props, partOf(instance, names, tags), root, instance)
      instance.destroy()
      return html
    },
  }
}

const STARS = [1, 2, 3, 4, 5]

const without = (props: Props, ...keys: string[]) =>
  Object.fromEntries(Object.entries(props).filter(([key]) => !keys.includes(key)))

/** Five stars, the Value and the Clear, named `Quality`. */
const rating = () =>
  builder(
    ratingPrimitive as unknown as Primitive,
    ratingTags as Record<string, string>,
    (_props, at, root, instance) => {
      const text = getRatingValueText(
        ratingModel(instance.state as RatingView, instance.options as never),
      )
      return root(
        STARS.map((value) => at('item', { value })).join('') +
          at('value', {}, text) +
          at('clear', { named: false }),
        'aria-label="Quality"',
      )
    },
    { options: (props) => without(props, 'field') },
  )

/** Five stars, the Root named `Average rating` with `named`. */
const ratingDisplay = () =>
  builder(
    ratingDisplayPrimitive as unknown as Primitive,
    ratingDisplayTags as Record<string, string>,
    ({ named }, at, root) =>
      root(
        STARS.map((index) => at('item', { index })).join(''),
        named ? 'aria-label="Average rating"' : '',
      ),
    {
      options: ({ named, value = 0, ...props }) => ({
        ...props,
        value,
        ...(named ? { 'aria-label': 'Average rating' } : {}),
      }),
    },
  )

/** The Label or an external `aria-labelledby`, the Control with an Indicator, four Markers and the Thumb, the Value. */
const angleSlider = () =>
  builder(
    angleSliderPrimitive as unknown as Primitive,
    angleSliderTags as Record<string, string>,
    ({ label }, at, root, instance) => {
      const view = instance.state as AngleSliderView
      const own = instance.options as AngleSliderOptions
      const text = formatAngleSliderValue(
        getAngleSliderValue(view, own),
        getRangeLocale(own.locale, view.hydrated),
        own.format,
      )
      return root(
        (label ? at('label', {}, 'Rotation') : '') +
          at(
            'control',
            {},
            at('indicator', {}) +
              [0, 90, 180, 270].map((value) => at('marker', { value })).join('') +
              at(
                'thumb',
                {},
                `<input ${attributesOf(instance, 'input', label ? {} : { 'aria-labelledby': 'external-label' })}>`,
              ),
          ) +
          at('value', {}, text),
        label ? '' : 'aria-labelledby="external-label"',
        // With no Field, the ids the primitive derives from the Field's are the upgrade's to write.
      ).replace(/ [\w-]+="undefined-[^"]*"/g, '')
    },
    { options: (props) => without(props, 'label', 'field'), unauthored: ['aria-live'] },
  )

const PICKER = 'hamur-color-picker'

/** A ColorPicker.Root named `Background` of the color `defaultValue`: its model and its markup around `inner`. */
function inPicker(defaultValue: string) {
  const target = colorPickerPrimitive as unknown as Primitive
  const picker = serverInstance(target, { defaultValue, ariaLabel: 'Background' })
  const model = getColorPickerModelOf(
    picker.state as ColorPickerView,
    picker.options as ColorPickerOptions,
  )
  const attributes = attributesOf(picker, 'root')
  const actions = (picker.api as { actions: unknown }).actions
  picker.destroy()
  const wrap = (inner: string) =>
    element(
      PICKER,
      'div',
      attributes,
      inner,
      `aria-label="Background" ${authoredOf(target, { defaultValue }).attributes}`,
    )
  return { model, actions, wrap }
}

/** `base` with the picker's element around it when the state has `picker`. */
function aroundPicker(base: WebBuilder, defaultValue: string): WebBuilder {
  return {
    ...base,
    tags: { ...base.tags, picker: 'div' },
    nameOf: (slot) => (slot === 'picker' ? PICKER : base.nameOf(slot)),
    properties: (props) => ({
      ...base.properties?.(props),
      ...(props.picker ? { [PICKER]: { value: defaultValue } } : {}),
    }),
    markup: (props) =>
      props.picker ? inPicker(defaultValue).wrap(base.markup(props)) : base.markup(props),
  }
}

/** One swatch, named `Brand` with `named`. */
const colorSwatch = () =>
  aroundPicker(
    builder(
      colorSwatchPrimitive as unknown as Primitive,
      colorSwatchTags as Record<string, string>,
      ({ named }, _at, root) => root('', named ? 'aria-label="Brand"' : ''),
      {
        options: ({ named, picker, ...props }) => ({
          ...props,
          ...(named ? { 'aria-label': 'Brand' } : {}),
          ...(picker ? { picker: inPicker('#336699').model } : {}),
        }),
      },
    ),
    '#336699',
  )

const PRESETS = ['#ff0000', '#00ff00', 'rgb(0 0 255 / 50%)']

/** Three Items in a Root named `Preset`; `named` names the first `Red`. */
const colorSwatchPicker = () =>
  aroundPicker(
    builder(
      colorSwatchPickerPrimitive as unknown as Primitive,
      colorSwatchPickerTags as Record<string, string>,
      ({ named }, at, root) =>
        root(
          PRESETS.map((value, index) =>
            at('item', {
              value,
              ...(named && index === 0 ? { 'aria-label': 'Red' } : {}),
            }),
          ).join(''),
          'aria-label="Preset"',
        ),
      {
        options: ({ picker, ...props }) => {
          const scope = picker ? inPicker('#00ff00') : undefined
          return {
            ...without(props, 'field', 'named'),
            ...(scope ? { picker: scope.model, pickerActions: scope.actions } : {}),
          }
        },
      },
    ),
    '#00ff00',
  )

/** The element of each part of the picker's template, by the key the template uses. */
const PICKER_PARTS: Record<string, [name: string, tag: string]> = {
  root: [PICKER, 'div'],
  value: [`${PICKER}-value`, 'span'],
  eyeDropper: [`${PICKER}-eye-dropper`, 'button'],
  trigger: [`${PICKER}-trigger`, 'button'],
  portal: [`${PICKER}-portal`, 'div'],
  positioner: [`${PICKER}-positioner`, 'div'],
  popup: [`${PICKER}-popup`, 'div'],
  close: [`${PICKER}-close`, 'button'],
  area: [`${PICKER}-area`, 'div'],
  areaThumb: [`${PICKER}-area-thumb`, 'div'],
  inputX: [`${PICKER}-area-input-x`, 'input'],
  inputY: [`${PICKER}-area-input-y`, 'input'],
  slider: [`${PICKER}-channel-slider`, 'div'],
  sliderThumb: [`${PICKER}-channel-slider-thumb`, 'div'],
  sliderInput: [`${PICKER}-channel-slider-input`, 'input'],
  wheel: [`${PICKER}-wheel`, 'div'],
  wheelThumb: [`${PICKER}-wheel-thumb`, 'div'],
  wheelInput: [`${PICKER}-wheel-input`, 'input'],
  input: [`${PICKER}-input`, 'input'],
  channelInput: [`${PICKER}-channel-input`, 'input'],
  swatch: ['hamur-color-swatch', 'div'],
}

/** The picker's options: the state's props without the template's switches. */
const pickerOptions = ({ trigger: _, field: __, inPlace: ___, ...props }: Props) => props

/**
 * ColorPicker: the Area, the hue and alpha ChannelSliders, the Wheel, Input, a red ChannelInput,
 * the Swatch, the Value and the EyeDropper, inline or in a closed popup behind a Trigger; each
 * part with a scope of its own is a server instance linked to the picker's.
 */
const colorPicker = (): WebBuilder => {
  const target = colorPickerPrimitive as unknown as Primitive
  const tags = Object.fromEntries(Object.entries(PICKER_PARTS).map(([key, [, tag]]) => [key, tag]))
  const names = (key: string) => PICKER_PARTS[key][0]
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), 'locale'].filter((name) => !LABELS.includes(name)),
    properties: (props) => ({
      [PICKER]: authoredOf(target, pickerOptions(props)).properties,
      [`${names('slider')}:nth-of-type(1)`]: { channel: 'hue' },
      [`${names('slider')}:nth-of-type(2)`]: { channel: 'alpha' },
      [names('channelInput')]: { channel: 'red' },
    }),
    markup(props) {
      const picker = serverInstance(target, {
        ...pickerOptions(props),
        ariaLabel: 'Background',
        formatLocale: 'en-US',
      })
      const model = getColorPickerModelOf(
        picker.state as ColorPickerView,
        picker.options as ColorPickerOptions,
      )
      const made = [picker]
      const scope = (primitive: unknown, own: Props = {}) => {
        const instance = serverInstance(primitive as Primitive, { root: picker, ...own })
        made.push(instance)
        return instance
      }
      const at = (key: string, attributes: string, inner = '', own = '') =>
        element(names(key), PICKER_PARTS[key][1], attributes, inner, own)
      let ids = 0
      // In a popup the five render the range inputs with no id; each input takes one when it binds.
      const range = (key: string, instance: ReturnType<typeof serverInstance>, slot: string) => {
        const id = props.trigger ? undefined : `${PICKER}-input-${++ids}`
        const own = id ? `id="${id}" ` : ''
        return `<${names(key)}><input ${own}${attributesOf(instance, slot, { inputId: id })}></${names(key)}>`
      }
      const area = scope(colorPickerAreaPrimitive)
      const hue = scope(colorPickerChannelSliderPrimitive, { channel: 'hue' })
      const alpha = scope(colorPickerChannelSliderPrimitive, { channel: 'alpha' })
      const wheel = scope(colorPickerWheelPrimitive)
      const input = scope(colorPickerInputPrimitive)
      const slider = (instance: ReturnType<typeof serverInstance>) =>
        at(
          'slider',
          attributesOf(instance, 'root'),
          at(
            'sliderThumb',
            attributesOf(instance, 'thumb'),
            range('sliderInput', instance, 'input'),
          ),
        )
      const red = getColorChannelState(model, 'red', {})
      const channel = serverInstance(numberFieldPrimitive as unknown as Primitive, {
        value: red.value,
        min: red.range.min,
        max: red.range.max,
        step: red.range.step,
        largeStep: red.range.largeStep,
        smallStep: red.range.step / 10,
        format: getColorChannelFormatOptions('red'),
        locale: model.locale,
        disabled: model.disabled,
        readOnly: model.readOnly,
      })
      made.push(channel)
      const swatch = serverInstance(colorSwatchPrimitive as unknown as Primitive, {
        picker: model,
      })
      made.push(swatch)
      const parts =
        at(
          'area',
          attributesOf(area, 'root'),
          at(
            'areaThumb',
            attributesOf(area, 'thumb'),
            range('inputX', area, 'inputX') + range('inputY', area, 'inputY'),
          ),
        ) +
        slider(hue) +
        slider(alpha) +
        at(
          'wheel',
          attributesOf(wheel, 'root'),
          at('wheelThumb', attributesOf(wheel, 'thumb'), range('wheelInput', wheel, 'input')),
        ) +
        `<${names('input')}><input ${attributesOf(input, 'root', { named: false })}></${names('input')}>` +
        `<${names('channelInput')}><input aria-label="${model.labels.red}" ${attributesOf(channel, 'control')}></${names('channelInput')}>` +
        at('swatch', attributesOf(swatch, 'root')) +
        at('value', attributesOf(picker, 'value'), getColorPickerInputText(model)) +
        at('eyeDropper', attributesOf(picker, 'eyeDropper', { named: false }))
      let inner = parts
      if (props.trigger) {
        const popover = serverInstance(popoverPrimitive as unknown as Primitive, {})
        made.push(popover)
        const named = getColorPickerTriggerProps(picker, { named: false, id: undefined })
        const trigger = [
          attributesOf(popover, 'trigger', { disabled: named.disabled }),
          `aria-label="${named['aria-label']}"`,
          named['data-empty'] === '' ? 'data-empty' : '',
        ]
          .filter(Boolean)
          .join(' ')
        const positioner = at(
          'positioner',
          attributesOf(popover, 'positioner'),
          at(
            'popup',
            `${attributesOf(popover, 'popup')} aria-label="Background"`.replace(
              /(?:^| )style(?:="")?(?= |$)/,
              '',
            ),
            parts + at('close', attributesOf(popover, 'close'), 'Done'),
          ),
        )
        inner =
          at('trigger', trigger) +
          (props.inPlace ? positioner : at('portal', attributesOf(popover, 'portal'), positioner))
      }
      const html = at(
        'root',
        attributesOf(picker, 'root'),
        inner,
        [
          'aria-label="Background"',
          authoredOf(target, pickerOptions(props)).attributes,
          'locale="en-US"',
        ]
          .filter(Boolean)
          .join(' '),
      )
      for (const instance of made) instance.destroy()
      return html
    },
  }
}

/** The color lane of BN-705. */
export const colorBuilders = (): Record<string, WebBuilder> => ({
  rating: rating(),
  'rating-display': ratingDisplay(),
  'angle-slider': angleSlider(),
  'color-swatch': colorSwatch(),
  'color-swatch-picker': colorSwatchPicker(),
  'color-picker': colorPicker(),
})
