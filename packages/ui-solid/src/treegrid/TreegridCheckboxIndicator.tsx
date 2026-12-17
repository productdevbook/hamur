import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getTreegridCheckboxInfo } from '@hamur/ui-dom/treegrid-primitive'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'
import { useTreegridCheckboxContext, useTreegridInstance } from './context'
import type { TreegridCheckboxState } from './TreegridRowCheckbox'

/**
 * Shows the tick of a `Treegrid.RowCheckbox` or `Treegrid.SelectAllCheckbox`, rendered while it
 * is checked or mixed.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridCheckboxIndicator(props: TreegridCheckboxIndicatorProps): JSX.Element {
  const instance = useTreegridInstance()
  const checkbox = useTreegridCheckboxContext()
  const rendered = useDerived(instance, (state, options) => {
    const info = getTreegridCheckboxInfo(state, options, checkbox())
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

export interface TreegridCheckboxIndicatorState extends TreegridCheckboxState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TreegridCheckboxIndicatorProps
  extends
    PartProps<TreegridCheckboxIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
