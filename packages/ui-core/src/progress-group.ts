import type { Props, StateAttributesMapping } from './props'
import { getProgressRootProps, getProgressStatusAttributes, getProgressValues } from './progress'
import type { ProgressStatus, ProgressValues } from './progress'
import {
  getRangeGroupAmount,
  getRangeGroupSum,
  rangeGroupStateAttributesMapping,
} from './range-group'
import type { RangeGroupIndicatorState } from './range-group'

export type ProgressGroupGetAriaValueText = (
  formattedValue: string,
  value: number | null,
  index: number,
) => string

/** `null` is indeterminate; a total at or past `max` is complete. */
export function getProgressGroupStatus(
  value: readonly number[] | null,
  max: number,
): ProgressStatus {
  if (value == null) {
    return 'indeterminate'
  }
  return getRangeGroupSum(value) >= max ? 'complete' : 'progressing'
}

/**
 * One item's values: its counted amount as a Progress from `0` to `max`, or indeterminate while
 * the group's `value` is `null`. A non-finite entry counts as `0` and stays determinate.
 */
export function getProgressGroupItemValues(
  entry: number | null | undefined,
  indeterminate: boolean,
  max: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): ProgressValues {
  return getProgressValues(
    indeterminate ? null : getRangeGroupAmount(entry),
    0,
    max,
    locale,
    format,
  )
}

export interface ProgressGroupItemPropsOptions {
  index: number
  max: number
  /** The raw entry, `null` while indeterminate, handed to `getAriaValueText`. */
  value: number | null
  values: ProgressValues
  labelId: string | undefined
  getAriaValueText?: ProgressGroupGetAriaValueText | undefined
}

/** The ARIA attributes of one item: a `progressbar` from `0` to `max`. */
export function getProgressGroupItemProps(options: ProgressGroupItemPropsOptions): Props {
  const { index, getAriaValueText } = options
  return getProgressRootProps({
    min: 0,
    max: options.max,
    value: options.value,
    values: options.values,
    labelId: options.labelId,
    getAriaValueText: getAriaValueText
      ? (formattedValue, value) => getAriaValueText(formattedValue, value, index)
      : undefined,
  })
}

export const progressGroupStateAttributesMapping: StateAttributesMapping<
  RangeGroupIndicatorState & { status: ProgressStatus }
> = {
  ...rangeGroupStateAttributesMapping,
  status: getProgressStatusAttributes,
}
