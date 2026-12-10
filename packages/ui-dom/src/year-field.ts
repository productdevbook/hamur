import { segmentFieldTreeOf } from './date-tree'
import { opt } from '@hamur/ui-core/primitive/index'
import { defineSegmentField, UNIT_FIELD_REASONS, segmentFieldTags } from './segment-field'

/**
 * YearField: a year in one segment,
 * as a primitive (01 · The primitive): the shared segment layer (`defineSegmentField`) of kind `year` with YearField's own options.
 */
export const yearFieldPrimitive = /* @__PURE__ */ defineSegmentField('year-field', 'year', {
  value: /* @__PURE__ */ opt.value<string | null, (typeof UNIT_FIELD_REASONS)[number]>({
    controlled: true,
    default: null,
    reasons: UNIT_FIELD_REASONS,
    doc: 'The year, `null` for none.',
  }),
  min: /* @__PURE__ */ opt.string({
    doc: 'The earliest valid year; a date or a month is read as its year.',
  }),
  max: /* @__PURE__ */ opt.string({
    doc: 'The latest valid year; a date or a month is read as its year.',
  }),
  isYearUnavailable: /* @__PURE__ */ opt.callback<(year: string) => boolean>({
    doc: 'Whether a year cannot be chosen.',
  }),
  autoComplete: /* @__PURE__ */ opt.enum(['off', 'bday', 'cc-exp'] as const, {
    default: 'off',
    doc: '`bday` or `cc-exp` gives the segment that autocomplete token.',
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const yearFieldTags = segmentFieldTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const yearFieldSamples = {
  value: [null, '2026'],
  defaultValue: [undefined, '0999'],
  max: [undefined, '2000'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const yearFieldTree = /* @__PURE__ */ segmentFieldTreeOf('YearField', 'Graduation')
