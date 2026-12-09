'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { parts } from '../root/RadioRoot'
import type { RadioRootState } from '../root/RadioRoot'

/**
 * Indicates whether the radio button is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Radio](https://base-ui.com/react/components/radio-group)
 */
export const RadioIndicator = parts.Indicator as unknown as React.ForwardRefExoticComponent<
  Omit<RadioIndicator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface RadioIndicatorProps extends BaseUIComponentProps<'span', RadioIndicatorState> {
  /**
   * Whether to keep the HTML element in the DOM when the radio button is inactive.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface RadioIndicatorState extends RadioRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export namespace RadioIndicator {
  export type Props = RadioIndicatorProps
  export type State = RadioIndicatorState
}
