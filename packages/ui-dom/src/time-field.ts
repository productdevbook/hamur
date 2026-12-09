import { segmentFieldTreeOf } from './date-tree'
import { opt } from '@hamur/ui-core/primitive/index'
import { defineSegmentField, SEGMENT_FIELD_REASONS, segmentFieldTags } from './segment-field'

/**
 * TimeField: a time of day in segments (hour, minute, optional seconds, day period),
 * as a primitive (01 · The primitive): the shared segment layer (`defineSegmentField`) of kind `time` with TimeField's own options.
 */
export const timeFieldPrimitive = /* @__PURE__ */ defineSegmentField('time-field', 'time', {
  value: /* @__PURE__ */ opt.value<string | null, (typeof SEGMENT_FIELD_REASONS)[number]>({
    controlled: true,
    default: null,
    reasons: SEGMENT_FIELD_REASONS,
    doc: 'The time, `null` for none.',
  }),
  min: /* @__PURE__ */ opt.string({ doc: 'The earliest valid time.' }),
  max: /* @__PURE__ */ opt.string({
    doc: 'The latest valid time. A `min` after `max` wraps across midnight.',
  }),
  hourCycle: /* @__PURE__ */ opt.enum([12, 24] as const, {
    doc: "The hour cycle, 12 (with a day period segment) or 24. The locale's by default.",
  }),
  granularity: /* @__PURE__ */ opt.enum(['hour', 'minute', 'second', 'millisecond'] as const, {
    doc: 'The finest segment shown.',
  }),
  step: /* @__PURE__ */ opt.number({ doc: 'The native `step` in seconds.' }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const timeFieldTags = segmentFieldTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const timeFieldSamples = {
  value: [null, '14:30'],
  defaultValue: [undefined, '09:05:30'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const timeFieldTree = /* @__PURE__ */ segmentFieldTreeOf('TimeField', 'Start')
