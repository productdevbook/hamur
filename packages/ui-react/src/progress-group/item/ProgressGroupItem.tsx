'use client'
import type * as React from 'react'
import {
  progressGroupItemPrimitive,
  progressGroupItemTags,
  progressGroupPrimitive,
  getProgressGroupItemValueChildren,
} from '@hamur/ui-dom/progress-group'
import { createParts, instanceContext, useRootInstance, usePart } from '../../internals/primitive'
import { withRangePresentation } from '../../utils/rangePresentation'
import type { RangeGroupItemState } from '@hamur/ui-core'
import type { ProgressGroupRootState } from '../root/ProgressGroupRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ProgressLabel } from '../../progress/root/ProgressRoot'
import type { ProgressValue } from '../../progress/value/ProgressValue'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'

export const progressGroupItemParts = createParts(progressGroupItemPrimitive, progressGroupItemTags)
const ItemRoot = progressGroupItemParts.Root as React.FC<
  ProgressGroupItem.Props & { root: unknown }
>

/**
 * The progress bar of one value, named by its item label: the group's legend entry.
 * Renders a `<div>` element.
 */
export function ProgressGroupItem(componentProps: ProgressGroupItem.Props) {
  const root = useRootInstance(instanceContext(progressGroupPrimitive), 'ProgressGroup')
  return (
    <ItemRoot {...componentProps} root={root}>
      {withRangePresentation(componentProps.children)}
    </ItemRoot>
  )
}

export interface ProgressGroupItemState extends ProgressGroupRootState, RangeGroupItemState {}

export interface ProgressGroupItemProps extends BaseUIComponentProps<
  'div',
  ProgressGroupItemState
> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of
   * this item. Wins over the root's `getAriaValueText`.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
  /**
   * The position in `value` of the amount this progress bar reads.
   */
  index: number
}

export namespace ProgressGroupItem {
  export type State = ProgressGroupItemState
  export type Props = ProgressGroupItemProps
}

/**
 * An accessible label for the progress bar.
 * Renders a `<span>` element.
 */
export const ProgressGroupItemLabel =
  progressGroupItemParts.Label as React.FC<ProgressGroupItemLabel.Props>

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 */
export function ProgressGroupItemValue(componentProps: ProgressGroupItemValue.Props) {
  const instance = useRootInstance(instanceContext(progressGroupItemPrimitive), 'ProgressGroupItem')
  // Resolved here rather than in the Item, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(instance.state.root?.options.locale as Intl.LocalesArgument)
  const children = getProgressGroupItemValueChildren(instance, locale, componentProps.children)
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export namespace ProgressGroupItemLabel {
  export type State = ProgressLabel.State
  export type Props = ProgressLabel.Props
}

export namespace ProgressGroupItemValue {
  export type State = ProgressValue.State
  export type Props = ProgressValue.Props
}
