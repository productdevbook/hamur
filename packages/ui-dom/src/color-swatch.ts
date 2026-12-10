import { getColorSwatchModel, styleToString } from '@hamur/ui-core'
import type { Color, ColorPickerModel, ColorSwatchLabels, ColorSwatchModel } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { getColorStyle } from './colorPicker'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const colorSwatchOptions = /* @__PURE__ */ defineOptions({
  color: /* @__PURE__ */ opt.value<string | null | undefined>({
    doc: 'The color, any CSS color string, or `null` for no color.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<ColorSwatchLabels> | undefined>({
    doc: 'The color name words and the name of no color.',
  }),
  getColorName: /* @__PURE__ */ opt.callback<(color: Color) => string>({
    doc: 'Names the color in place of the generated name.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale of the transparency percentage.',
  }),
  /** The locale the renderer formats with while hydrating when `locale` is not given. */
  formatLocale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({ internal: true }),
  /** The model of the `ColorPicker.Root` the swatch is placed within, from the renderer. */
  picker: /* @__PURE__ */ opt.value<ColorPickerModel | undefined>({ internal: true }),
})

type ColorSwatchFlags = ResolvedOptions<typeof colorSwatchOptions>

export interface ColorSwatchRuntime {
  key?: unknown[]
  model?: ColorSwatchModel
}

export interface ColorSwatchView {
  readonly runtime: ColorSwatchRuntime
}

/**
 * The swatch's model, kept while its inputs are equal: the picker's shown color when placed in a
 * `ColorPicker.Root` with no `color`, else `color`, named with the picker's labels, locale and
 * `getColorName` unless the swatch gives its own.
 */
export function colorSwatchModel(state: ColorSwatchView, options: ColorSwatchFlags) {
  const { runtime } = state
  const { picker, color, labels, locale, formatLocale, getColorName } = options
  const key = [picker, color, labels, locale, formatLocale, getColorName]
  if (runtime.model && runtime.key?.every((part, index) => Object.is(part, key[index]))) {
    return runtime.model
  }
  runtime.key = key
  const shown = color === undefined ? picker : undefined
  runtime.model = getColorSwatchModel({
    color: shown ? (shown.empty ? null : shown.displayColor) : color,
    gamut: picker?.gamut,
    labels: picker ? { ...picker.labels, ...labels } : labels,
    locale: shown ? (locale ?? shown.locale) : (formatLocale ?? picker?.locale),
    getColorName: getColorName ?? picker?.getColorName,
  })
  return runtime.model
}

const flag = (on: boolean) => (on ? '' : undefined)

/**
 * ColorSwatch as a primitive (01 · The primitive): one `role="img"` part named by its color's
 * description unless `aria-label` or `aria-labelledby` is given, with `--color` and
 * `--color-opaque`. Placed in a `ColorPicker.Root` (the internal `picker` option) it shows the
 * picker's color unless `color` is given.
 */
export const colorSwatchPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-swatch',
  options: colorSwatchOptions,
  state: () => ({ runtime: {} as ColorSwatchRuntime }),
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'img',
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (props['aria-labelledby'] == null ? colorSwatchModel(state, options).label : undefined),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        style: (state, options) => {
          const model = colorSwatchModel(state, options)
          return styleToString(getColorStyle(model.css, model.cssOpaque))
        },
        'data-empty': (state, options) => flag(colorSwatchModel(state, options).empty),
        'data-transparent': (state, options) => flag(colorSwatchModel(state, options).transparent),
      },
      state: (state, options) => {
        const model = colorSwatchModel(state, options)
        return { empty: model.empty, transparent: model.transparent }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const colorSwatchTags = { root: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const colorSwatchDocs = {
  component: 'ColorSwatch',
  source: 'packages/ui-dom/src/color-swatch.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'ColorSwatchRoot',
      description:
        "An image of one color, named by the color's description. Inside `ColorPicker.Root` it shows\nthe picker's color unless `color` is given.\nRenders a `<div>` element.",
      options: true,
      attributes: {
        'data-empty': 'Present when there is no color.',
        'data-transparent': "Present when the color's alpha is below 1.",
      },
      cssVariables: {
        '--color': { description: 'The color.', type: 'color' },
        '--color-opaque': { description: 'The color at alpha 1.', type: 'color' },
      },
      props: {
        color: {
          type: 'string | null',
          description:
            "The color, any CSS color string, or `null` for no color. Inside `ColorPicker.Root` the\npicker's color by default.",
        },
        labels: {
          type: 'Partial<ColorSwatchLabels>',
          description:
            "The color name words and the name of no color, in English by default. Inside\n`ColorPicker.Root` the picker's.",
        },
        getColorName: {
          type: '((color: Color) => string)',
          description:
            "Names the color in place of the generated name. Inside `ColorPicker.Root` the picker's.",
        },
        locale: {
          type: 'Intl.LocalesArgument',
          description:
            "The locale of the transparency percentage. Defaults to the user's runtime locale.",
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const colorSwatchSamples = {
  color: [undefined, null, '#ff0000', 'rgb(0 0 255 / 50%)', 'nope'],
}

export const colorSwatchTree: PartTree = {
  component: 'ColorSwatch',
  root: {
    part: 'ColorPicker.Root',
    props: { 'aria-label': 'Background', defaultValue: '#336699' },
    when: 'picker',
    children: [
      {
        part: 'Root',
        keep: true,
        bind: { 'aria-label': { when: 'named', value: 'Brand' } },
        options: true,
      },
    ],
  },
}
