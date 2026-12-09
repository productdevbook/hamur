import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getGridListRowInfo } from '@hamur/ui-dom/grid-list'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'
import { useGridListInstance, useGridListItemRow } from './context'

/**
 * Shows whether the row is selected. A press toggles the row's selection.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemIndicator(props: GridListItemIndicatorProps): JSX.Element {
  const instance = useGridListInstance()
  const row = useGridListItemRow()
  const selected = useDerived(
    instance,
    (state, options) => getGridListRowInfo(state, options, row()).selected,
  )
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(selected, ref)
  return usePart(
    instance,
    'itemIndicator',
    merge(props, {
      partKey: createUniqueId(),
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      get row() {
        return row()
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

export interface GridListItemIndicatorProps
  extends
    PartProps<GridListItemIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
