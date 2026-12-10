import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isTreeRowOn } from '@hamur/ui-dom/tree'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'
import { useTreeInstance, useTreeItemRow } from './context'

/**
 * Shows whether the item is selected or checked. A press toggles the item in a `multiple` tree.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemIndicator(props: TreeItemIndicatorProps): JSX.Element {
  const instance = useTreeInstance()
  const row = useTreeItemRow()
  const on = useDerived(instance, (state, options) => isTreeRowOn(state, options, row()))
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(on, ref)
  return usePart(
    instance,
    'itemIndicator',
    merge(props, {
      key: createUniqueId(),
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

export interface TreeItemIndicatorProps
  extends
    PartProps<TreeItemIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
