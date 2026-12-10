import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { OverflowListIndicatorState as CoreOverflowListIndicatorState } from '@hamur/ui-core'
import { getOverflowListIndicatorState } from '@hamur/ui-dom/overflow-list'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useOverflowListInstance } from './OverflowListRoot'

/**
 * Holds the app's trigger for the hidden Items, placed where the trigger belongs. Hidden while
 * no Item is hidden, unless `alwaysVisible`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export function OverflowListIndicator(props: OverflowListIndicatorProps): JSX.Element {
  const instance = useOverflowListInstance()
  const state = useDerived(instance, (view, options) =>
    getOverflowListIndicatorState(view, options, props.alwaysVisible),
  )
  // Read through getters: a function child runs once and its text follows, as it does for the
  // part's state, so a button it renders keeps focus while the count changes.
  const view = {
    get hiddenCount() {
      return state().hiddenCount
    },
    get label() {
      return state().label
    },
  }
  const own = merge(props, {
    get children() {
      const { children } = props
      return typeof children === 'function'
        ? (children as (state: OverflowListIndicatorState) => JSX.Element)(view)
        : children
    },
  })
  return usePart(instance, 'indicator', own as UsePartProps, 'div')
}

export interface OverflowListIndicatorState extends CoreOverflowListIndicatorState {
  /**
   * The number of hidden Items.
   */
  hiddenCount: number
  /**
   * The trigger's name, from the Root's `labels`.
   */
  label: string
}

export interface OverflowListIndicatorProps
  extends
    PartProps<OverflowListIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the Indicator shows while no Item is hidden.
   * @default false
   */
  alwaysVisible?: boolean | undefined
}

export namespace OverflowListIndicator {
  export type State = OverflowListIndicatorState
  export type Props = OverflowListIndicatorProps
}
