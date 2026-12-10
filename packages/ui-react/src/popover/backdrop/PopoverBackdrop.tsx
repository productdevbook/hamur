'use client'
import type * as React from 'react'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

/**
 * An overlay displayed beneath the popover.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export const PopoverBackdrop = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')
  .Backdrop as unknown as React.ForwardRefExoticComponent<
  Omit<PopoverBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopoverBackdropState {
  /**
   * Whether the popover is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface PopoverBackdropProps extends BaseUIComponentProps<'div', PopoverBackdropState> {}

export namespace PopoverBackdrop {
  export type State = PopoverBackdropState
  export type Props = PopoverBackdropProps
}
