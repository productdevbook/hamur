import type { Props, StateAttributesMapping } from './props'
import { formatRangeValue, valueToPercent } from './range'

/** Shared by MeterGroup and ProgressGroup (decision 55, `docs/design/log/meter-group.md`). */

export interface RangeGroupEntry {
  /** The entry as counted: a non-finite or negative entry is `0`. */
  amount: number
  /** Where the segment starts, as an unrounded percentage of the track. */
  start: number
  /** The segment's length, as an unrounded percentage of the track. */
  size: number
  /** Whether the amount is `0`. */
  empty: boolean
}

export interface RangeGroupLayout {
  entries: RangeGroupEntry[]
  /** The sum of the amounts. */
  total: number
  /** Whether the total exceeds `max`. */
  overflow: boolean
}

export interface RangeGroupState {
  /** Whether the total exceeds `max`. */
  overflow: boolean
}

export interface RangeGroupItemState extends RangeGroupState {
  /** The position of the item's value in `value`. */
  index: number
}

export interface RangeGroupIndicatorState extends RangeGroupItemState {
  /** Whether the indicator's value counts as `0`. */
  empty: boolean
}

/** An entry as the group counts it: anything but a finite, non-negative number is `0`. */
export function getRangeGroupAmount(entry: number | null | undefined): number {
  return entry != null && Number.isFinite(entry) && entry > 0 ? entry : 0
}

/** The sum of the counted amounts. */
export function getRangeGroupSum(value: readonly number[]): number {
  let total = 0
  for (const entry of value) {
    total += getRangeGroupAmount(entry)
  }
  return total
}

/**
 * Each segment ends at the running sum including its own amount, so the last one ends exactly at
 * the total's share. Past `max` the scale is the total; a scale of `0` or below draws nothing.
 */
export function getRangeGroupLayout(value: readonly number[], max: number): RangeGroupLayout {
  const total = getRangeGroupSum(value)
  const overflow = total > max
  const scale = overflow ? total : max
  const share = (amount: number) => (scale > 0 ? valueToPercent(amount, 0, scale) : 0)
  let running = 0
  const entries = value.map((entry) => {
    const amount = getRangeGroupAmount(entry)
    const start = share(running)
    running += amount
    return { amount, start, size: share(running) - start, empty: amount === 0 }
  })
  return { entries, total, overflow }
}

/** The root is a `group` named by its label; the values are on the items. */
export function getRangeGroupRootProps(labelId: string | undefined): Props {
  return { 'aria-labelledby': labelId, role: 'group' }
}

/** The inline style of a segment: the two variables, then the position Meter's indicator uses. */
export function getRangeGroupIndicatorStyle(
  prefix: string,
  start: number,
  size: number,
): Record<string, string> {
  return {
    [`--${prefix}-indicator-start`]: `${start}%`,
    [`--${prefix}-indicator-size`]: `${size}%`,
    insetInlineStart: `${start}%`,
    width: `${size}%`,
    height: 'inherit',
  }
}

/** The total's text: with `format`, else as an unclamped percentage of `max`. */
export function getRangeGroupTotal(
  total: number,
  max: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): string {
  const percentage = valueToPercent(total, 0, max)
  return formatRangeValue(total, Number.isNaN(percentage) ? 0 : percentage, locale, format)
}

export const rangeGroupStateAttributesMapping: StateAttributesMapping<RangeGroupIndicatorState> = {
  index: (index) => ({ 'data-index': String(index) }),
}

export type RangeGroupPart = 'Item' | 'Indicator'

/** The warning for an `Item` or `Indicator` whose `index` is not a position of `value`. */
export function getRangeGroupIndexWarning(
  component: string,
  part: RangeGroupPart,
  index: number,
  length: number,
): string | null {
  if (Number.isInteger(index) && index >= 0 && index < length) {
    return null
  }
  return (
    `<${component}.${part}> has index ${index}, but \`value\` has ${length} entries, ` +
    `so it shows no value. ` +
    `Give it an \`index\` from 0 to ${length - 1}, or add the entry to \`value\`.`
  )
}

/**
 * The development warnings of a group: each entry of `value` with no mounted `Item`, and each
 * mounted `Item` whose index is outside `value`.
 */
export function getRangeGroupWarnings(
  component: string,
  length: number,
  itemIndices: Iterable<number>,
): string[] {
  const mounted = new Set(itemIndices)
  const warnings: string[] = []
  for (let index = 0; index < length; index += 1) {
    if (!mounted.has(index)) {
      warnings.push(
        `<${component}.Root> has no <${component}.Item index={${index}}>, ` +
          `so screen readers cannot reach the value at index ${index}. ` +
          `Render one Item per entry of \`value\`, visually hidden when no legend is shown.`,
      )
    }
  }
  for (const index of mounted) {
    const warning = getRangeGroupIndexWarning(component, 'Item', index, length)
    if (warning) {
      warnings.push(warning)
    }
  }
  return warnings
}
