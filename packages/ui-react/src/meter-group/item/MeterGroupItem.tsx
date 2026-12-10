'use client'
import type * as React from 'react'
import {
  meterGroupItemPrimitive,
  meterGroupItemTags,
  meterGroupPrimitive,
  getMeterGroupItemValueChildren,
} from '@hamur/ui-dom/meter-group'
import { createParts, instanceContext, useRootInstance, usePart } from '../../internals/primitive'
import { withRangePresentation } from '../../utils/rangePresentation'
import type { RangeGroupItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import type { MeterLabel } from '../../meter/root/MeterRoot'
import type { MeterValue } from '../../meter/value/MeterValue'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'

export const meterGroupItemParts = createParts(meterGroupItemPrimitive, meterGroupItemTags)
const ItemRoot = meterGroupItemParts.Root as React.FC<MeterGroupItem.Props & { root: unknown }>

/**
 * The meter of one value, named by its item label: the group's legend entry.
 * Renders a `<div>` element.
 */
export function MeterGroupItem(componentProps: MeterGroupItem.Props) {
  const root = useRootInstance(instanceContext(meterGroupPrimitive), 'MeterGroup')
  return (
    <ItemRoot {...componentProps} root={root}>
      {withRangePresentation(componentProps.children)}
    </ItemRoot>
  )
}

export interface MeterGroupItemState extends RangeGroupItemState {}

export interface MeterGroupItemProps extends BaseUIComponentProps<'div', MeterGroupItemState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of
   * this item. Wins over the root's `getAriaValueText`.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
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
export const MeterGroupItemLabel = meterGroupItemParts.Label as React.FC<MeterGroupItemLabel.Props>

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 */
export function MeterGroupItemValue(componentProps: MeterGroupItemValue.Props) {
  const instance = useRootInstance(instanceContext(meterGroupItemPrimitive), 'MeterGroupItem')
  // Resolved here rather than in the Item, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(instance.state.root?.options.locale as Intl.LocalesArgument)
  const children = getMeterGroupItemValueChildren(instance, locale, componentProps.children)
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export namespace MeterGroupItemLabel {
  export type State = MeterLabel.State
  export type Props = MeterLabel.Props
}

export namespace MeterGroupItemValue {
  export type State = MeterValue.State
  export type Props = MeterValue.Props
}
