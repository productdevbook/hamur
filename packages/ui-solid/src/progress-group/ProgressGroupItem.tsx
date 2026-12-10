import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getProgressGroupItemValueChildren,
  progressGroupItemPrimitive,
  progressGroupItemTags,
  progressGroupPrimitive,
} from '@hamur/ui-dom/progress-group'
import type { RangeGroupItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { itemOf, itemValue } from '../internals/range-group'
import { withRangePresentation } from '../internals/range'
import type { ProgressLabelProps } from '../progress/ProgressRoot'
import type { ProgressValueProps } from '../progress/ProgressValue'
import type { ProgressGroupRootState } from './ProgressGroupRoot'

const itemParts = createParts(
  progressGroupItemPrimitive,
  progressGroupItemTags,
  undefined,
  itemOf(progressGroupPrimitive, 'ProgressGroup'),
)

/**
 * The progress bar of one value, named by its item label: the group's legend entry.
 * Renders a `<div>` element.
 */
export function ProgressGroupItem(props: ProgressGroupItemProps): JSX.Element {
  return createComponent(itemParts.Root, withRangePresentation(props) as never)
}

export interface ProgressGroupItemState extends ProgressGroupRootState, RangeGroupItemState {}

export interface ProgressGroupItemProps
  extends
    PartProps<ProgressGroupItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of
   * this item. Wins over the root's `getAriaValueText`.
   */
  'aria-valuetext'?: string | undefined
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
export function ProgressGroupItemLabel(props: ProgressLabelProps): JSX.Element {
  return createComponent(itemParts.Label, props as never)
}

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 */
export function ProgressGroupItemValue(props: ProgressValueProps): JSX.Element {
  return itemValue(
    props,
    progressGroupItemPrimitive,
    'ProgressGroupItem',
    getProgressGroupItemValueChildren,
  ) as JSX.Element
}
