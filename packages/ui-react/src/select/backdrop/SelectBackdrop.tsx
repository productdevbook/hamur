'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { selectParts } from '../root/SelectRoot'

/**
 * An overlay displayed beneath the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectBackdrop = selectParts.Backdrop as unknown as React.ForwardRefExoticComponent<
  Omit<SelectBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SelectBackdropState {
  /**
   * Whether the component is open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface SelectBackdropProps extends BaseUIComponentProps<'div', SelectBackdropState> {}

export namespace SelectBackdrop {
  export type State = SelectBackdropState
  export type Props = SelectBackdropProps
}
