'use client'
import * as React from 'react'
import { isTreeRowOn } from '@hamur/ui-dom/tree'
import type { TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useSelect } from '../../internals/primitive'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useTreeInstance, useTreeItemPart, useTreeItemRow } from '../root/TreeRoot'

/**
 * Shows whether the item is selected or checked. A press toggles the item in a `multiple` tree.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemIndicator(
  props: TreeItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useTreeInstance()
  const row = useTreeItemRow()
  const on = useSelect(instance, (state: TreeView, options: TreeOptions) =>
    isTreeRowOn(state, options, row),
  )
  const { mounted, transitionStatus, setMounted } = useTransitionStatus(on)
  const indicatorRef = React.useRef<HTMLSpanElement | null>(null)
  useOpenChangeComplete({
    batch: true,
    enabled: !on,
    open: on,
    ref: indicatorRef,
    onComplete() {
      if (!on) {
        setMounted(false)
      }
    },
  })
  return useTreeItemPart(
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

export interface TreeItemIndicatorState {
  /**
   * Whether the item is selected (without `cascade`).
   */
  selected: boolean
  /**
   * Whether the item is checked (with `cascade`).
   */
  checked: boolean
  /**
   * Whether some of the item's descendants are checked, not all (with `cascade`).
   */
  indeterminate: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TreeItemIndicatorProps extends BaseUIComponentProps<
  'span',
  TreeItemIndicatorState
> {
  children?: React.ReactNode
  /**
   * Whether to keep the element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TreeItemIndicator {
  export type State = TreeItemIndicatorState
  export type Props = TreeItemIndicatorProps
}
