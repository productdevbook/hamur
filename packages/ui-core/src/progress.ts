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

export type ProgressStatus = 'indeterminate' | 'progressing' | 'complete'

export interface ProgressState {
  /** The current status. */
  status: ProgressStatus
}

export interface ProgressValues {
  status: ProgressStatus
  /** The value clamped to the range; `null` while indeterminate. */
  clampedValue: number | null
  /** The value as a `0`-`100` percentage of the range; `null` while indeterminate. */
  percentageValue: number | null
  /** The formatted clamped value; empty while indeterminate. */
  formattedValue: string
  /** The default `aria-valuetext`. */
  defaultAriaValueText: string
}

/**
 * `value === null` (or any non-finite value) keeps Progress indeterminate. Otherwise one clamped
 * value and one normalized percentage feed the status, `aria-valuenow`, the formatted text, the
 * default `aria-valuetext` and the indicator width, for any `min`/`max`.
 */
export function getProgressValues(
  value: number | null | undefined,
  min: number,
  max: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): ProgressValues {
  if (value == null || !Number.isFinite(value)) {
    return {
      status: 'indeterminate',
      clampedValue: null,
      percentageValue: null,
      formattedValue: '',
      defaultAriaValueText: 'indeterminate progress',
    }
  }
  const percentageValue = getRangePercentage(value, min, max)
  const clampedValue = clampValue(value, min, max)
  // The clamped value is formatted so visible and accessible text stay in sync with
  // `aria-valuenow` and the indicator fill.
  const formattedValue = formatRangeValue(clampedValue, percentageValue, locale, format)
  return {
    status: clampedValue === max ? 'complete' : 'progressing',
    clampedValue,
    percentageValue,
    formattedValue,
    defaultAriaValueText: formattedValue,
  }
}

export interface ProgressRootPropsOptions {
  min: number
  max: number
  value: number | null
  values: ProgressValues
  labelId: string | undefined
  getAriaValueText?: ((formattedValue: string, value: number | null) => string) | undefined
}

export function getProgressRootProps(options: ProgressRootPropsOptions): Props {
  const { values, getAriaValueText } = options
  return getRangeRootProps({
    role: 'progressbar',
    min: options.min,
    max: options.max,
    now: values.clampedValue ?? undefined,
    valueText: getAriaValueText
      ? getAriaValueText(values.formattedValue, options.value)
      : values.defaultAriaValueText,
    labelId: options.labelId,
  })
}

const STATUS_ATTRIBUTES: Record<ProgressStatus, string> = {
  progressing: 'data-progressing',
  complete: 'data-complete',
  indeterminate: 'data-indeterminate',
}

/** The data attribute of a status. */
export function getProgressStatusAttributes(status: ProgressStatus): Record<string, string> | null {
  const name = STATUS_ATTRIBUTES[status]
  return name ? { [name]: '' } : null
}

/**
 * What the value part shows. It follows `status` rather than re-deriving it: a non-finite
 * `value` is also indeterminate and has no formatted text to show.
 */
export function getProgressValueText(
  status: ProgressStatus,
  formattedValue: string,
): { argument: string; display: string | null } {
  const indeterminate = status === 'indeterminate'
  return {
    argument: indeterminate ? 'indeterminate' : formattedValue,
    display: indeterminate ? null : formattedValue,
  }
}

const progressOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<number | null>({
    required: true,
    doc: 'The current value. The component is indeterminate when value is `null`.',
  }),
  min: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The minimum value.',
  }),
  max: /* @__PURE__ */ opt.number({
    default: 100,
    doc: 'The maximum value.',
  }),
  format: /* @__PURE__ */ opt.value<Intl.NumberFormatOptions>({
    doc: 'Options to format the value.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc:
      "The locale used by `Intl.NumberFormat` when formatting the value. Defaults to the user's " +
      'runtime locale. When server rendering, `en-US` is used until hydration.',
  }),
  getAriaValueText: /* @__PURE__ */ opt.callback<
    (formattedValue: string, value: number | null) => string
  >({
    doc:
      'Accepts a function which returns a string value that provides a human-readable text ' +
      'alternative for the current value of the progress bar.',
  }),
})

export type ProgressOptions = ResolvedOptions<typeof progressOptions>

export interface ProgressView {
  readonly hydrated: boolean
  readonly labels: number
}

const isKnown = (value: number | null | undefined): value is number =>
  value != null && Number.isFinite(value)

function statusOf(_: unknown, { value, min, max }: ProgressOptions): ProgressStatus {
  if (!isKnown(value)) return 'indeterminate'
  return clampValue(value, min, max) === max ? 'complete' : 'progressing'
}

const valuesOf = (state: ProgressView, options: ProgressOptions) =>
  getProgressValues(
    options.value,
    options.min,
    options.max,
    getRangeLocale(options.locale, state.hydrated),
    options.format,
  )

const stateOf = (state: unknown, options: ProgressOptions): ProgressState => ({
  status: statusOf(state, options),
})

const statusAttrs = {
  'data-progressing': (state: unknown, options: ProgressOptions) =>
    statusOf(state, options) === 'progressing' ? '' : undefined,
  'data-complete': (state: unknown, options: ProgressOptions) =>
    statusOf(state, options) === 'complete' ? '' : undefined,
  'data-indeterminate': (state: unknown, options: ProgressOptions) =>
    statusOf(state, options) === 'indeterminate' ? '' : undefined,
}

/**
 * What Progress's value part renders as its children: `children(formattedValue, value)` when
 * given (`'indeterminate'` while indeterminate), else the formatted value (nothing while
 * indeterminate). `locale` is the one the renderer's part formats with (`getRangeLocale`).
 */
export function getProgressValueChildren<T>(
  options: ProgressOptions,
  locale: Intl.LocalesArgument | undefined,
  children?: ((formattedValue: string, value: number | null) => T) | null,
): T | string | null {
  const { status, formattedValue } = getProgressValues(
    options.value,
    options.min,
    options.max,
    locale,
    options.format,
  )
  const text = getProgressValueText(status, formattedValue)
  return typeof children === 'function' ? children(text.argument, options.value) : text.display
}

/**
 * Progress as a primitive (01 · The primitive): a progress bar whose five parts carry its status.
 * `value: null` (or a non-finite value) is indeterminate. The label names the root once it is in
 * the page, so the server markup has no `aria-labelledby`, as upstream's.
 */
export const progressPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'progress',
  options: progressOptions,
  state: (): ProgressView => ({ hydrated: false, labels: 0 }),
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
        ...statusAttrs,
        'aria-labelledby': /* @__PURE__ */ ref('label', undefined, (state) => state.labels > 0),
        'aria-valuemax': (_, options) => String(options.max),
        'aria-valuemin': (_, options) => String(options.min),
        'aria-valuenow': (_, { value, min, max }) =>
          isKnown(value) ? String(clampValue(value, min, max)) : undefined,
        'aria-valuetext': (state, options) => {
          const values = valuesOf(state, options)
          return options.getAriaValueText
            ? options.getAriaValueText(values.formattedValue, options.value)
            : values.defaultAriaValueText
        },
        role: 'progressbar',
      },
      state: stateOf,
    }),
    track: slot({ attrs: statusAttrs, state: stateOf }),
    indicator: slot({
      attrs: {
        ...statusAttrs,
        style: (_, { value, min, max }) =>
          getRangeIndicatorStyleText(isKnown(value) ? getRangePercentage(value, min, max) : null),
      },
      state: stateOf,
    }),
    value: slot({
      attrs: { ...statusAttrs, 'aria-hidden': 'true' },
      // It formats the value, so the part renders again when the text it shows changes.
      state: (state, options): ProgressState => ({ status: valuesOf(state, options).status }),
    }),
    label: slot({
      attrs: { ...statusAttrs, role: 'presentation' },
      bind: (_, part) => part.api.label(),
      state: stateOf,
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const progressTags = {
  root: 'div',
  track: 'div',
  indicator: 'div',
  value: 'span',
  label: 'span',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const progressDocs = {
  component: 'Progress',
  source: 'packages/ui-core/src/progress.ts',
  parts: {
    Indicator: {
      slot: 'indicator',
      export: 'ProgressIndicator',
      description: 'Visualizes the completion status of the task.\nRenders a `<div>` element.',
      attributes: {
        'data-complete': 'Present when the progress has completed.',
        'data-indeterminate': 'Present when the progress is in indeterminate state.',
        'data-progressing': 'Present while the progress is progressing.',
      },
    },
    Label: {
      slot: 'label',
      export: 'ProgressLabel',
      description: 'An accessible label for the progress bar.\nRenders a `<span>` element.',
      attributes: {
        'data-complete': 'Present when the progress has completed.',
        'data-indeterminate': 'Present when the progress is in indeterminate state.',
        'data-progressing': 'Present while the progress is progressing.',
      },
      accepted: ['id'],
    },
    Root: {
      slot: 'root',
      export: 'ProgressRoot',
      description:
        'Groups all parts of the progress bar and provides the task completion status to screen readers.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-complete': 'Present when the progress has completed.',
        'data-indeterminate': 'Present when the progress is in indeterminate state.',
        'data-progressing': 'Present while the progress is progressing.',
      },
      props: {
        value: {
          type: 'number | null',
        },
        'aria-valuetext': {
          type: 'string',
          default: null,
          required: false,
          description:
            'A string value that provides a user-friendly name for `aria-valuenow`, the current value of the progress bar.',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number | null) => string)',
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
      export: 'ProgressTrack',
      description: 'Contains the progress bar indicator.\nRenders a `<div>` element.',
      attributes: {
        'data-complete': 'Present when the progress has completed.',
        'data-indeterminate': 'Present when the progress is in indeterminate state.',
        'data-progressing': 'Present while the progress is progressing.',
      },
    },
    Value: {
      slot: 'value',
      export: 'ProgressValue',
      description: 'A text element displaying the current value.\nRenders a `<span>` element.',
      attributes: {
        'data-complete': 'Present when the progress has completed.',
        'data-indeterminate': 'Present when the progress is in indeterminate state.',
        'data-progressing': 'Present while the progress is progressing.',
      },
      props: {
        children: {
          type: '((formattedValue: string | null, value: number | null) => React.ReactNode) | null',
          default: null,
          required: false,
          description: '',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const progressSamples = {
  value: [null, 0, 30, 100],
  min: [undefined, 20],
  max: [undefined, 40],
  format: [undefined, { style: 'currency', currency: 'USD' }],
}

export const progressTree: PartTree = {
  component: 'Progress',
  root: {
    part: 'Root',
    options: true,
    bind: { value: 'value' },
    children: [
      { part: 'Label', when: 'label', children: ['Upload'] },
      {
        part: 'Value',
        fn: { args: ['$formatted', '$raw'], when: 'valueChildren' },
        children: [{ read: ['$formatted', '$raw'], template: '$0 of $1' }],
      },
      { part: 'Track', children: [{ part: 'Indicator' }] },
    ],
  },
}
