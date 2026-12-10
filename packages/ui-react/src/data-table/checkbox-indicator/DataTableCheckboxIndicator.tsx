'use client'
import * as React from 'react'
import { getDataTableCheckboxInfo } from '@hamur/ui-dom/data-table-primitive'
import type { DataTableView, DataTableOptions } from '@hamur/ui-dom/data-table-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useDataTableInstance } from '../root/DataTableRoot'
import { useDataTableCheckboxContext } from './DataTableCheckboxContext'
import type { DataTableCheckboxState } from '../row-checkbox/DataTableRowCheckbox'

const selectRevision = (state: DataTableView) => state.revision

/**
 * Shows the tick of a `DataTable.RowCheckbox` or `DataTable.SelectAllCheckbox`, rendered while
 * it is checked or mixed.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableCheckboxIndicator(
  componentProps: DataTableCheckboxIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useDataTableInstance()
  const checkbox = useDataTableCheckboxContext()
  useSelect(instance, selectRevision)
  const info = getDataTableCheckboxInfo(
    instance.state as unknown as DataTableView,
    instance.options as unknown as DataTableOptions,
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

export interface DataTableCheckboxIndicatorState extends DataTableCheckboxState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface DataTableCheckboxIndicatorProps extends BaseUIComponentProps<
  'span',
  DataTableCheckboxIndicatorState
> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace DataTableCheckboxIndicator {
  export type State = DataTableCheckboxIndicatorState
  export type Props = DataTableCheckboxIndicatorProps
}
