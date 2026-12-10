'use client'
import * as React from 'react'
import type { DateString, MonthString, REASONS, YearString } from '@hamur/ui-core'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import {
  createSegmentFieldRoot,
  useControlledCheck,
} from '../../internals/segment-field/segmentField'
import type {
  DateFieldRootBaseProps,
  DateFieldRootChangeEventReason,
  DateFieldRootState,
} from '../../date-field/root/DateFieldRootImpl'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'

/**
 * Groups all parts of a field that edits a year in one segment. Values are year strings such as
 * `'2026'` (four digits, zero-padded below 1000). `onValueChange` is called only with a complete
 * year, or `null`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Year Field](https://base-ui.com/react/components/year-field)
 */
export function YearFieldRoot(componentProps: YearFieldRoot.Props): React.JSX.Element {
  useControlledCheck('year', componentProps)
  const Root = createSegmentFieldRoot(yearFieldPrimitive)
  return <Root {...componentProps} />
}

export interface YearFieldRootProps extends DateFieldRootBaseProps {
  /**
   * The year, `null` for none. Use when controlled.
   */
  value?: YearString | null | undefined
  /**
   * The year when initially rendered. Use when uncontrolled.
   */
  defaultValue?: YearString | null | undefined
  /**
   * Event handler called when the year changes: a complete year, or `null` when the field is
   * cleared. Never called with a partial value; use `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: YearString | null, eventDetails: YearFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid year (`'1990'`). A date or a month is read as its year. A year before it
   * is invalid; typing is not blocked.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest valid year. A date or a month is read as its year. A year after it is invalid;
   * typing is not blocked.
   */
  max?: DateString | MonthString | YearString | undefined
  /**
   * Whether a year cannot be chosen. A year for which it returns `true` is invalid.
   */
  isYearUnavailable?: ((year: YearString) => boolean) | undefined
  /**
   * `'bday'` gives the segment the `bday-year` autocomplete token, `'cc-exp'` the `cc-exp-year`
   * one.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
}

export namespace YearFieldRoot {
  export type State = DateFieldRootState
  export type Props = YearFieldRootProps
  export type ChangeEventReason = YearFieldRootChangeEventReason
  export type ChangeEventDetails = YearFieldRootChangeEventDetails
}

export type YearFieldRootChangeEventReason = DateFieldRootChangeEventReason | typeof REASONS.none

export type YearFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<YearFieldRootChangeEventReason>

export type { DateFieldRootState as YearFieldRootState }
