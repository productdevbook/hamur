import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getDataTableCheckboxInfo } from '@hamur/ui-dom/data-table-primitive'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'
import { useDataTableCheckboxContext, useDataTableInstance } from './context'
import type { DataTableCheckboxState } from './DataTableRowCheckbox'

/**
 * Shows the tick of a `DataTable.RowCheckbox` or `DataTable.SelectAllCheckbox`, rendered while
 * it is checked or mixed.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableCheckboxIndicator(props: DataTableCheckboxIndicatorProps): JSX.Element {
  const instance = useDataTableInstance()
  const checkbox = useDataTableCheckboxContext()
  const rendered = useDerived(instance, (state, options) => {
    const info = getDataTableCheckboxInfo(state, options, checkbox())
    return info.checked || info.indeterminate
  })
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(rendered, ref)
  return usePart(
    instance,
    'checkboxIndicator',
    merge(props, {
      key: createUniqueId(),
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      get checkbox() {
        return checkbox()
      },
      get keepMounted() {
        return props.keepMounted || mounted()
      },
      get transitionStatus() {
        return transitionStatus()
      },
    }) as UsePartProps,
    'span',
  )
}

export interface DataTableCheckboxIndicatorState extends DataTableCheckboxState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface DataTableCheckboxIndicatorProps
  extends
    PartProps<DataTableCheckboxIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
