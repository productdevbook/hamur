import type { Props } from './props'
import { getMeterRootProps, getMeterValues } from './meter'
import type { MeterValues } from './meter'
import { getRangeGroupAmount } from './range-group'

export type MeterGroupGetAriaValueText = (
  formattedValue: string,
  value: number,
  index: number,
) => string

/** One item's values: its counted amount as a Meter from `0` to `max`. */
export function getMeterGroupItemValues(
  entry: number | undefined,
  max: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): MeterValues {
  return getMeterValues(getRangeGroupAmount(entry), 0, max, locale, format)
}

export interface MeterGroupItemPropsOptions {
  index: number
  max: number
  /** The raw entry, handed to `getAriaValueText`. */
  value: number
  values: MeterValues
  labelId: string | undefined
  getAriaValueText?: MeterGroupGetAriaValueText | undefined
}

/** The ARIA attributes of one item: a `meter` from `0` to `max`. */
export function getMeterGroupItemProps(options: MeterGroupItemPropsOptions): Props {
  const { index, getAriaValueText } = options
  return getMeterRootProps({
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
