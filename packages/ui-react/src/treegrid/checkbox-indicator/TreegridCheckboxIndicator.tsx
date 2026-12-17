'use client'
import * as React from 'react'
import { getTreegridCheckboxInfo } from '@hamur/ui-dom/treegrid-primitive'
import type { TreegridOptions, TreegridView } from '@hamur/ui-dom/treegrid-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useTreegridInstance } from '../root/TreegridRoot'
import { useTreegridCheckboxContext } from './TreegridCheckboxContext'
import type { TreegridCheckboxState } from '../row-checkbox/TreegridRowCheckbox'

const selectRevision = (state: TreegridView) => state.revision

/**
 * Shows the tick of a `Treegrid.RowCheckbox` or `Treegrid.SelectAllCheckbox`, rendered while it
 * is checked or mixed.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridCheckboxIndicator(
  componentProps: TreegridCheckboxIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useTreegridInstance()
  const checkbox = useTreegridCheckboxContext()
  useSelect(instance, selectRevision)
  const info = getTreegridCheckboxInfo(
    instance.state as unknown as TreegridView,
    instance.options as unknown as TreegridOptions,
    checkbox,
  )
  const rendered = info.checked || info.indeterminate
  // The enter and exit of the indicator: it stays mounted until its exit animation ends.
  const { mounted, transitionStatus, setMounted } = useTransitionStatus(rendered)
  const indicatorRef = React.useRef<HTMLSpanElement | null>(null)
  useOpenChangeComplete({
    batch: true,
    enabled: !rendered,
    open: rendered,
    ref: indicatorRef,
    onComplete() {
      if (!rendered) {
        setMounted(false)
      }
    },
  })
  const props = {
    ...componentProps,
    ref: useMergedRefs(componentProps.ref, indicatorRef),
    partKey: React.useId(),
    checkbox,
    keepMounted: componentProps.keepMounted || mounted,
    transitionStatus,
  }
  return usePart(instance, 'checkboxIndicator', props as unknown as UsePartProps, 'span')
}

export interface TreegridCheckboxIndicatorState extends TreegridCheckboxState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TreegridCheckboxIndicatorProps extends BaseUIComponentProps<
  'span',
  TreegridCheckboxIndicatorState
> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TreegridCheckboxIndicator {
  export type State = TreegridCheckboxIndicatorState
  export type Props = TreegridCheckboxIndicatorProps
}
