'use client'
import * as React from 'react'
import { getGridListRowInfo } from '@hamur/ui-dom/grid-list'
import type { GridListOptions, GridListView } from '@hamur/ui-dom/grid-list'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useSelect } from '../../internals/primitive'
import {
  useGridListInstance,
  useGridListItemContext,
  useGridListItemPart,
} from '../root/GridListRoot'

/**
 * Shows whether the row is selected. A press toggles the row's selection.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemIndicator(
  props: GridListItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useGridListInstance()
  const row = useGridListItemContext()
  const selected = useSelect(
    instance,
    React.useCallback(
      (state: GridListView, options: GridListOptions) =>
        getGridListRowInfo(state, options, row).selected,
      [row],
    ),
  )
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
  return useGridListItemPart(
    'itemIndicator',
    {
      ...props,
      ref: useMergedRefs(props.ref, indicatorRef),
      keepMounted: props.keepMounted || mounted,
      transitionStatus,
    },
    'span',
  )
}

export interface GridListItemIndicatorState {
  /**
   * Whether the row is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface GridListItemIndicatorProps extends BaseUIComponentProps<
  'span',
  GridListItemIndicatorState
> {
  children?: React.ReactNode
  /**
   * Whether to keep the element in the DOM when the row is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace GridListItemIndicator {
  export type State = GridListItemIndicatorState
  export type Props = GridListItemIndicatorProps
}
