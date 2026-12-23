import { resolveDurationFieldConfig } from '@hamur/ui-core'
import { opt } from '@hamur/ui-core/primitive/index'
import { segmentFieldTreeOf } from './date-tree'
import {
  defineSegmentField,
  segmentFieldOptions,
  segmentFieldTags,
  UNIT_FIELD_REASONS,
} from './segment-field'

/** The shared options without those of a value that can be incomplete or that starts from today. */
function durationSharedOptions() {
  const {
    onIncompleteChange: _onIncompleteChange,
    forceLeadingZeros: _forceLeadingZeros,
    placeholderValue: _placeholderValue,
    today: _today,
    timeZone: _timeZone,
    ...shared
  } = segmentFieldOptions
  return shared
}

/**
 * DurationField: a length of time in segments (days, hours, minutes, seconds, milliseconds), as a
 * primitive: the shared segment layer (`defineSegmentField`) of kind `duration` with
 * DurationField's own options. An empty segment counts as 0 once another one is filled.
 */
export const durationFieldPrimitive = /* @__PURE__ */ defineSegmentField(
  'duration-field',
  'duration',
  {
    value: /* @__PURE__ */ opt.value<string | null, (typeof UNIT_FIELD_REASONS)[number]>({
      controlled: true,
      default: null,
      reasons: UNIT_FIELD_REASONS,
      doc: 'The duration as an ISO 8601 string such as `PT1H30M`, `null` for none.',
    }),
    min: /* @__PURE__ */ opt.string({ doc: 'The shortest valid duration.' }),
    max: /* @__PURE__ */ opt.string({
      doc: 'The longest valid duration. It bounds the first segment, which otherwise ends at 999.',
    }),
    largestUnit: /* @__PURE__ */ opt.enum(['days', 'hours', 'minutes', 'seconds'] as const, {
      default: 'hours',
      doc: 'The unit of the first segment. Values are written with it as their largest unit.',
    }),
    granularity: /* @__PURE__ */ opt.enum(['hour', 'minute', 'second', 'millisecond'] as const, {
      doc: 'The finest segment shown: the minute, or finer when `step` needs it.',
    }),
    step: /* @__PURE__ */ opt.number({
      doc: "How far an arrow key moves, in seconds: a whole number of one segment's unit, within it.",
    }),
    unitDisplay: /* @__PURE__ */ opt.enum(['short', 'narrow', 'none'] as const, {
      default: 'short',
      doc: 'How the unit words are written; `none` separates the numbers with the time separator.',
    }),
  },
  resolveDurationFieldConfig,
  /* @__PURE__ */ durationSharedOptions(),
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const durationFieldTags = segmentFieldTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const durationFieldSamples = {
  value: [null, 'PT1H30M'],
  defaultValue: [undefined, 'P2DT5M'],
  max: [undefined, 'PT24H'],
}

/** The parts the server HTML renders, in their nesting. */
export const durationFieldTree = /* @__PURE__ */ segmentFieldTreeOf('DurationField', 'Length')
