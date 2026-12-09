import type { PartTree } from './primitive'
import { defineOptions, definePrimitive, opt, ref } from './primitive'
import type { ResolvedOptions } from './primitive'
import type { Props } from './props'
import {
  clampValue,
  formatRangeValue,
  getRangeIndicatorStyleText,
  getRangeLocale,
  getRangePercentage,
  getRangeRootProps,
} from './range'

export interface MeterValues {
  /** The value clamped to the range. */
  clampedValue: number
  /** The value as a `0`-`100` percentage of the range. */
  percentageValue: number
  /** The formatted clamped value. */
  formattedValue: string
}

export function getMeterValues(
  value: number,
  min: number,
  max: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): MeterValues {
  const percentageValue = getRangePercentage(value, min, max)
  const clampedValue = clampValue(Number.isNaN(value) ? min : value, min, max)
  // The clamped value is formatted so visible and accessible text stay in sync with
  // `aria-valuenow` and the indicator fill. The raw value stays the second argument of
  // `getAriaValueText`.
  const formattedValue = formatRangeValue(clampedValue, percentageValue, locale, format)
  return { clampedValue, percentageValue, formattedValue }
}

export interface MeterRootPropsOptions {
  min: number
  max: number
  value: number
  values: MeterValues
  labelId: string | undefined
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
}

export function getMeterRootProps(options: MeterRootPropsOptions): Props {
  const { values, getAriaValueText } = options
  return getRangeRootProps({
    role: 'meter',
    min: options.min,
    max: options.max,
    now: values.clampedValue,
    valueText: getAriaValueText
      ? getAriaValueText(values.formattedValue, options.value)
      : values.formattedValue,
    labelId: options.labelId,
  })
}

const meterOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.number({ required: true, doc: 'The current value.' }),
  min: /* @__PURE__ */ opt.number({ default: 0, doc: 'The minimum value' }),
  max: /* @__PURE__ */ opt.number({ default: 100, doc: 'The maximum value' }),
  format: /* @__PURE__ */ opt.value<Intl.NumberFormatOptions>({
    doc: 'Options to format the value.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc:
      "The locale used by `Intl.NumberFormat` when formatting the value. Defaults to the user's " +
      'runtime locale. When server rendering, `en-US` is used until hydration.',
  }),
  getAriaValueText: /* @__PURE__ */ opt.callback<(formattedValue: string, value: number) => string>(
    {
      doc:
        'A function that returns a string value that provides a human-readable text alternative ' +
        'for `aria-valuenow`, the current value of the meter.',
    },
  ),
})

export type MeterOptions = ResolvedOptions<typeof meterOptions>

export interface MeterView {
  readonly hydrated: boolean
  readonly labels: number
}

const valuesOf = (state: MeterView, options: MeterOptions) =>
  getMeterValues(
    options.value,
    options.min,
    options.max,
    getRangeLocale(options.locale, state.hydrated),
    options.format,
  )

const noState = () => ({})

/**
 * What Meter's value part renders as its children: `children(formattedValue, value)` when given,
 * else the formatted value. `locale` is the one the renderer's part formats with
 * (`getRangeLocale`).
 */
export function getMeterValueChildren<T>(
  options: MeterOptions,
  locale: Intl.LocalesArgument | undefined,
  children?: ((formattedValue: string, value: number) => T) | null,
): T | string {
  const { formattedValue } = getMeterValues(
    options.value,
    options.min,
    options.max,
    locale,
    options.format,
  )
  return typeof children === 'function' ? children(formattedValue, options.value) : formattedValue
}

/**
 * Meter as a primitive (01 · The primitive): a value within a known range. The label names the
 * root once it is in the page, so the server markup has no `aria-labelledby`, as upstream's.
 */
export const meterPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'meter',
  options: meterOptions,
  state: (): MeterView => ({ hydrated: false, labels: 0 }),
  client: () => ({ hydrated: true }),
  api: (context) => ({
    /** Counts a label in the page, which the root's `aria-labelledby` names; returns its removal. */
    label() {
      context.set('labels', context.state.labels + 1)
      return () => context.set('labels', context.state.labels - 1)
    },
  }),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'aria-labelledby': /* @__PURE__ */ ref('label', undefined, (state) => state.labels > 0),
        'aria-valuemax': (_, options) => String(options.max),
        'aria-valuemin': (_, options) => String(options.min),
        'aria-valuenow': (_, { value, min, max }) =>
          String(clampValue(Number.isNaN(value) ? min : value, min, max)),
        'aria-valuetext': (state, options) => {
          const { formattedValue } = valuesOf(state, options)
          return options.getAriaValueText
            ? options.getAriaValueText(formattedValue, options.value)
            : formattedValue
        },
        role: 'meter',
      },
      state: noState,
    }),
    track: slot({ state: noState }),
    indicator: slot({
      attrs: {
        style: (_, { value, min, max }) =>
          getRangeIndicatorStyleText(getRangePercentage(value, min, max)),
      },
      state: noState,
    }),
    value: slot({
      attrs: { 'aria-hidden': 'true' },
      // It formats the value, so the part renders again when the text it shows changes.
      state: (state, options) => {
        valuesOf(state, options)
        return {}
      },
    }),
    label: slot({
      attrs: { role: 'presentation' },
      bind: (_, part) => part.api.label(),
      state: noState,
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const meterTags = {
  root: 'div',
  track: 'div',
  indicator: 'div',
  value: 'span',
  label: 'span',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const meterDocs = {
  component: 'Meter',
  source: 'packages/ui-core/src/meter.ts',
  parts: {
    Indicator: {
      slot: 'indicator',
      export: 'MeterIndicator',
      description:
        'Visualizes the position of the value along the range.\nRenders a `<div>` element.',
      attributes: {},
    },
    Label: {
      slot: 'label',
      export: 'MeterLabel',
      description: 'An accessible label for the meter.\nRenders a `<span>` element.',
      attributes: {},
      accepted: ['id'],
    },
    Root: {
      slot: 'root',
      export: 'MeterRoot',
      description:
        'Groups all parts of the meter and provides the value for screen readers.\nRenders a `<div>` element.',
      options: true,
      attributes: {},
      props: {
        'aria-valuetext': {
          type: 'string',
          default: null,
          required: false,
          description:
            'A string value that provides a user-friendly name for `aria-valuenow`, the current value of the meter.',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string)',
        },
        locale: {
          type: 'Intl.LocalesArgument',
          description:
            "The locale used by `Intl.NumberFormat` when formatting the value.\nDefaults to the user's runtime locale.\nWhen server rendering, `en-US` is used until hydration.",
        },
        format: {
          type: 'Intl.NumberFormatOptions',
        },
      },
    },
    Track: {
      slot: 'track',
      export: 'MeterTrack',
      description:
        'Contains the meter indicator and represents the entire range of the meter.\nRenders a `<div>` element.',
      attributes: {},
    },
    Value: {
      slot: 'value',
      export: 'MeterValue',
      description: 'A text element displaying the current value.\nRenders a `<span>` element.',
      attributes: {},
      props: {
        children: {
          type: '((formattedValue: string, value: number) => React.ReactNode) | null',
          default: null,
          required: false,
          description: '',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const meterSamples = {
  value: [0, 30, 100],
  min: [undefined, 20],
  max: [undefined, 40],
  format: [undefined, { style: 'currency', currency: 'USD' }],
}

export const meterTree: PartTree = {
  component: 'Meter',
  root: {
    part: 'Root',
    options: true,
    bind: { value: 'value' },
    children: [
      { part: 'Label', when: 'label', children: ['Storage'] },
      {
        part: 'Value',
        fn: { args: ['$formatted', '$raw'], when: 'valueChildren' },
        children: [{ read: ['$formatted', '$raw'], template: '$0 of $1' }],
      },
      { part: 'Track', children: [{ part: 'Indicator' }] },
    ],
  },
}
