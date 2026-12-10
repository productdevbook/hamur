'use client'
import type * as React from 'react'
import { parts } from '../root/CheckboxRoot'
import type { CheckboxRootState } from '../root/CheckboxRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

/**
 * Indicates whether the checkbox is ticked.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export const CheckboxIndicator = parts.Indicator as unknown as React.ForwardRefExoticComponent<
  Omit<CheckboxIndicator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CheckboxIndicatorState extends CheckboxRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface CheckboxIndicatorProps extends BaseUIComponentProps<
  'span',
  CheckboxIndicatorState
> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CheckboxIndicator {
  export type State = CheckboxIndicatorState
  export type Props = CheckboxIndicatorProps
}
