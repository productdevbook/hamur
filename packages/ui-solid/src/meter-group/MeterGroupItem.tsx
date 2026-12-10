import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getMeterGroupItemValueChildren,
  meterGroupItemPrimitive,
  meterGroupItemTags,
  meterGroupPrimitive,
} from '@hamur/ui-dom/meter-group'
import type { RangeGroupItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { itemOf, itemValue } from '../internals/range-group'
import { withRangePresentation } from '../internals/range'
import type { MeterLabelProps } from '../meter/MeterRoot'
import type { MeterValueProps } from '../meter/MeterValue'

const itemParts = createParts(
  meterGroupItemPrimitive,
  meterGroupItemTags,
  undefined,
  itemOf(meterGroupPrimitive, 'MeterGroup'),
)

/**
 * The meter of one value, named by its item label: the group's legend entry.
 * Renders a `<div>` element.
 */
export function MeterGroupItem(props: MeterGroupItemProps): JSX.Element {
  return createComponent(itemParts.Root, withRangePresentation(props) as never)
}

export interface MeterGroupItemState extends RangeGroupItemState {}

export interface MeterGroupItemProps
  extends
    PartProps<MeterGroupItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of
   * this item. Wins over the root's `getAriaValueText`.
   */
  'aria-valuetext'?: string | undefined
  /**
   * The position in `value` of the amount this meter reads.
   */
  index: number
}

export namespace MeterGroupItem {
  export type State = MeterGroupItemState
  export type Props = MeterGroupItemProps
}

/**
 * An accessible label for the meter.
 * Renders a `<span>` element.
 */
export function MeterGroupItemLabel(props: MeterLabelProps): JSX.Element {
  return createComponent(itemParts.Label, props as never)
}

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 */
export function MeterGroupItemValue(props: MeterValueProps): JSX.Element {
  return itemValue(
    props,
    meterGroupItemPrimitive,
    'MeterGroupItem',
    getMeterGroupItemValueChildren,
  ) as JSX.Element
}
