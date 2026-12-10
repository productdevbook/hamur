import { segmentFieldTreeOf } from './date-tree'
import { opt } from '@hamur/ui-core/primitive/index'
import { defineSegmentField, SEGMENT_FIELD_REASONS, segmentFieldTags } from './segment-field'

/**
 * DateField: a date in segments (month, day, year in the locale's order),
 * as a primitive (01 · The primitive): the shared segment layer (`defineSegmentField`) of kind `date` with DateField's own options.
 */
export const dateFieldPrimitive = /* @__PURE__ */ defineSegmentField('date-field', 'date', {
  value: /* @__PURE__ */ opt.value<string | null, (typeof SEGMENT_FIELD_REASONS)[number]>({
    controlled: true,
    default: null,
    reasons: SEGMENT_FIELD_REASONS,
    doc: 'The date, `null` for none.',
  }),
  min: /* @__PURE__ */ opt.string({ doc: 'The earliest valid date.' }),
  max: /* @__PURE__ */ opt.string({ doc: 'The latest valid date.' }),
  isDateUnavailable: /* @__PURE__ */ opt.callback<(date: string) => boolean>({
    doc: 'Whether a date cannot be chosen.',
  }),
  step: /* @__PURE__ */ opt.number({ doc: 'The native `step` of the date in days.' }),
  autoComplete: /* @__PURE__ */ opt.enum(['off', 'bday'] as const, {
    default: 'off',
    doc: '`bday` gives the segments the birthday autocomplete tokens.',
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const dateFieldTags = segmentFieldTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const dateFieldSamples = {
  value: [null, '2026-11-07'],
  defaultValue: [undefined, '1999-02-28'],
  name: [undefined, 'birthday'],
  min: [undefined, '2027-01-01'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const dateFieldTree = /* @__PURE__ */ segmentFieldTreeOf('DateField', 'Birthday')
