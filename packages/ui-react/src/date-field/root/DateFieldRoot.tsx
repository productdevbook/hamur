'use client'
import type * as React from 'react'
import type { DateString } from '@hamur/ui-core'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { createSegmentFieldRoot } from '../../internals/segment-field/segmentField'
import type {
  DateFieldRootBaseProps,
  DateFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason,
  DateFieldRootState,
} from './DateFieldRootImpl'

/**
 * Groups all parts of a field that edits a date in segments (month, day, year in the locale's
 * order). Values are ISO 8601 strings such as `'2026-11-07'`. `onValueChange` is called only with
 * a complete, real date, or `null`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export const DateFieldRoot = createSegmentFieldRoot(dateFieldPrimitive) as (
  componentProps: DateFieldRoot.Props,
) => React.JSX.Element

export interface DateFieldRootProps extends DateFieldRootBaseProps {
  /**
   * The date, `null` for none. Use when controlled.
   */
  value?: DateString | null | undefined
  /**
   * The date when initially rendered. Use when uncontrolled.
   */
  defaultValue?: DateString | null | undefined
  /**
   * Event handler called when the date changes: a complete, real date, or `null` when a complete
   * field loses a segment or is cleared. Never called with a partial value; use
   * `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: DateString | null, eventDetails: DateFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid date (`'2026-01-01'`). A date before it is invalid; typing is not blocked.
   */
  min?: DateString | undefined
  /**
   * The latest valid date. A date after it is invalid; typing is not blocked.
   */
  max?: DateString | undefined
  /**
   * Whether a date cannot be chosen. A date for which it returns `true` is invalid.
   */
  isDateUnavailable?: ((date: DateString) => boolean) | undefined
  /**
   * The native `step` of the date in days.
   */
  step?: number | undefined
  /**
   * `'bday'` gives the segments the `bday-day`, `bday-month` and `bday-year` autocomplete tokens.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | undefined
}

export namespace DateFieldRoot {
  export type State = DateFieldRootState
  export type Props = DateFieldRootProps
  export type ChangeEventReason = DateFieldRootChangeEventReason
  export type ChangeEventDetails = DateFieldRootChangeEventDetails
}

export type { DateFieldRootState, DateFieldRootChangeEventDetails, DateFieldRootChangeEventReason }
