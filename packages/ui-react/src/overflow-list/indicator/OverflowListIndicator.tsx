'use client'
import type * as React from 'react'
import type { OverflowListIndicatorState as CoreOverflowListIndicatorState } from '@hamur/ui-core'
import { getOverflowListIndicatorState } from '@hamur/ui-dom/overflow-list'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useOverflowListInstance } from '../root/OverflowListRoot'

/**
 * Holds the app's trigger for the hidden Items, placed where the trigger belongs. Hidden while
 * no Item is hidden, unless `alwaysVisible`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export function OverflowListIndicator(componentProps: OverflowListIndicator.Props) {
  const instance = useOverflowListInstance()
  const { children } = componentProps
  let content = children as React.ReactNode
  if (typeof children === 'function') {
    const { hiddenCount, label } = getOverflowListIndicatorState(
      instance.state as never,
      instance.options as never,
      componentProps.alwaysVisible,
    )
    content = children({ hiddenCount, label })
  }
  return usePart(
    instance,
    'indicator',
    {
      ...componentProps,
      children: content,
      suppressHydrationWarning: instance.options.renderBeforeHydration || undefined,
    } as UsePartProps,
    'div',
  )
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

export interface OverflowListIndicatorProps extends Omit<
  BaseUIComponentProps<'div', OverflowListIndicatorState>,
  'children'
> {
  /**
   * Whether the Indicator shows while no Item is hidden.
   * @default false
   */
  alwaysVisible?: boolean | undefined
  /**
   * The trigger, or a function of the Indicator's state that returns it.
   */
  children?: React.ReactNode | ((state: OverflowListIndicatorState) => React.ReactNode)
}

export namespace OverflowListIndicator {
  export type State = OverflowListIndicatorState
  export type Props = OverflowListIndicatorProps
}
