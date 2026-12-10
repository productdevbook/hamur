'use client'
import * as React from 'react'
import type { DateString, MonthString, REASONS, YearString } from '@hamur/ui-core'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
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
 * Groups all parts of a field that edits a month in segments (month and year in the locale's
 * order). Values are month strings such as `'2026-11'`. `onValueChange` is called only with a
 * complete month, or `null`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Month Field](https://base-ui.com/react/components/month-field)
 */
export function MonthFieldRoot(componentProps: MonthFieldRoot.Props): React.JSX.Element {
  useControlledCheck('month', componentProps)
  const Root = createSegmentFieldRoot(monthFieldPrimitive)
  return <Root {...componentProps} />
}

export interface MonthFieldRootProps extends DateFieldRootBaseProps {
  /**
   * The month, `null` for none. Use when controlled.
   */
  value?: MonthString | null | undefined
  /**
   * The month when initially rendered. Use when uncontrolled.
   */
  defaultValue?: MonthString | null | undefined
  /**
   * Event handler called when the month changes: a complete month, or `null` when a complete
   * field loses a segment or is cleared. Never called with a partial value; use
   * `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: MonthString | null, eventDetails: MonthFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid month (`'2026-01'`). A date is read as its month, a year as its January.
   * A month before it is invalid; typing is not blocked.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest valid month. A date is read as its month, a year as its December. A month after
   * it is invalid; typing is not blocked.
   */
  max?: DateString | MonthString | YearString | undefined
  /**
   * Whether a month cannot be chosen. A month for which it returns `true` is invalid.
   */
  isMonthUnavailable?: ((month: MonthString) => boolean) | undefined
  /**
   * `'bday'` gives the segments the `bday-month` and `bday-year` autocomplete tokens, `'cc-exp'`
   * the `cc-exp-month` and `cc-exp-year` ones.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
}

export namespace MonthFieldRoot {
  export type State = DateFieldRootState
  export type Props = MonthFieldRootProps
  export type ChangeEventReason = MonthFieldRootChangeEventReason
  export type ChangeEventDetails = MonthFieldRootChangeEventDetails
}

export type MonthFieldRootChangeEventReason = DateFieldRootChangeEventReason | typeof REASONS.none

export type MonthFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<MonthFieldRootChangeEventReason>

export type { DateFieldRootState as MonthFieldRootState }
