import { rollingNumberPrimitive, rollingNumberTags } from '@hamur/ui-dom/rolling-number'
import { textAttribute } from '../internals/own-parts'
import { defineParts } from '../internals/primitive'
import { placesHooks } from './places'

export type { RollingNumberDirection, RollingNumberState, RollingNumberTrend } from '@hamur/ui-core'

/**
 * A formatted number whose digits move when the value changes: `<hamur-rolling-number>`, which
 * renders its own parts.
 */
export const RollingNumber = defineParts(rollingNumberPrimitive, rollingNumberTags, {
  native: ['value', 'display', 'number', 'text', 'digit', 'glyph', 'status'],
  parts: { root: { ...placesHooks, options: textAttribute('locale') } },
}).Root
