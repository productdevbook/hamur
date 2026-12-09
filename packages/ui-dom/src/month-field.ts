import { segmentFieldTreeOf } from './date-tree'
import { opt } from '@hamur/ui-core/primitive/index'
import { defineSegmentField, UNIT_FIELD_REASONS, segmentFieldTags } from './segment-field'

/**
 * MonthField: a month in segments (month and year in the locale's order),
 * as a primitive (01 · The primitive): the shared segment layer (`defineSegmentField`) of kind `month` with MonthField's own options.
 */
export const monthFieldPrimitive = /* @__PURE__ */ defineSegmentField('month-field', 'month', {
  value: /* @__PURE__ */ opt.value<string | null, (typeof UNIT_FIELD_REASONS)[number]>({
    controlled: true,
    default: null,
    reasons: UNIT_FIELD_REASONS,
    doc: 'The month, `null` for none.',
  }),
  min: /* @__PURE__ */ opt.string({
    doc: 'The earliest valid month; a date is read as its month, a year as its January.',
  }),
  max: /* @__PURE__ */ opt.string({
    doc: 'The latest valid month; a date is read as its month, a year as its December.',
  }),
  isMonthUnavailable: /* @__PURE__ */ opt.callback<(month: string) => boolean>({
    doc: 'Whether a month cannot be chosen.',
  }),
  autoComplete: /* @__PURE__ */ opt.enum(['off', 'bday', 'cc-exp'] as const, {
    default: 'off',
    doc: '`bday` or `cc-exp` gives the segments those autocomplete tokens.',
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const monthFieldTags = segmentFieldTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const monthFieldSamples = {
  value: [null, '2026-11'],
  defaultValue: [undefined, '1999-02'],
  min: [undefined, '2027'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const monthFieldTree = /* @__PURE__ */ segmentFieldTreeOf('MonthField', 'Expiry')
