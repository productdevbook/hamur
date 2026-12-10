'use client'
import * as React from 'react'
import { isTransferListItemSelected } from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListListView } from '@hamur/ui-dom/transfer-list-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { TransferListItemContext } from '../item/TransferListItem'
import { useTransferListListInstance } from '../list/TransferListList'

const selectSelection = (state: TransferListListView) => state.selection

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListItemIndicator(
  componentProps: TransferListItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useTransferListListInstance()
  const value = React.useContext(TransferListItemContext)
  useSelect(instance, selectSelection)
  const selected = isTransferListItemSelected(instance.state as never, value)
  // The enter and exit of the indicator: it stays mounted until its exit animation ends.
  const { mounted, setMounted, transitionStatus } = useTransitionStatus(selected)
  const indicatorRef = React.useRef<HTMLSpanElement | null>(null)
  useOpenChangeComplete({
    batch: true,
    enabled: !selected,
    open: selected,
    ref: indicatorRef,
    onComplete() {
      if (!selected) setMounted(false)
    },
  })
  const props = {
    ...componentProps,
    ref: useMergedRefs(componentProps.ref, indicatorRef),
    value,
    keepMounted: componentProps.keepMounted || mounted,
    transitionStatus,
    children: componentProps.children ?? '✔️',
  }
  return usePart(instance, 'itemIndicator', props as UsePartProps, 'span')
}

export interface TransferListItemIndicatorState {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TransferListItemIndicatorProps extends BaseUIComponentProps<
  'span',
  TransferListItemIndicatorState
> {
  children?: React.ReactNode
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TransferListItemIndicator {
  export type State = TransferListItemIndicatorState
  export type Props = TransferListItemIndicatorProps
}
