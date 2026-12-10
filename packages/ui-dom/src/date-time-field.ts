import { segmentFieldTreeOf } from './date-tree'
import { opt } from '@hamur/ui-core/primitive/index'
import { defineSegmentField, SEGMENT_FIELD_REASONS, segmentFieldTags } from './segment-field'

/**
 * DateTimeField: a date and a time in segments,
 * as a primitive (01 · The primitive): the shared segment layer (`defineSegmentField`) of kind `datetime` with DateTimeField's own options.
 */
export const dateTimeFieldPrimitive = /* @__PURE__ */ defineSegmentField(
  'date-time-field',
  'datetime',
  {
    value: /* @__PURE__ */ opt.value<string | null, (typeof SEGMENT_FIELD_REASONS)[number]>({
      controlled: true,
      default: null,
      reasons: SEGMENT_FIELD_REASONS,
      doc: 'The date and time, `null` for none.',
    }),
    min: /* @__PURE__ */ opt.string({ doc: 'The earliest valid value.' }),
    max: /* @__PURE__ */ opt.string({ doc: 'The latest valid value.' }),
    hourCycle: /* @__PURE__ */ opt.enum([12, 24] as const, {
      doc: "The hour cycle, 12 (with a day period segment) or 24. The locale's by default.",
    }),
    granularity: /* @__PURE__ */ opt.enum(['hour', 'minute', 'second', 'millisecond'] as const, {
      doc: 'The finest segment shown.',
    }),
    step: /* @__PURE__ */ opt.number({ doc: 'The native `step` in seconds.' }),
    isDateUnavailable: /* @__PURE__ */ opt.callback<(date: string) => boolean>({
      doc: 'Whether a date cannot be chosen.',
    }),
  },
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const dateTimeFieldTags = segmentFieldTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const dateTimeFieldSamples = {
  value: [null, '2026-11-07T14:30'],
  defaultValue: [undefined, '1999-02-28 09:05'],
  max: [undefined, '2000-01-01T00:00'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const dateTimeFieldTree = /* @__PURE__ */ segmentFieldTreeOf('DateTimeField', 'Meeting')
