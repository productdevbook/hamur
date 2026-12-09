'use client'
import * as React from 'react'
import type { Align, BaseUIComponentProps, Side } from '../internals/primitive-popup'
import { PositionerScopeContext, toastPart } from './scope'

/**
 * Displays an element positioned against the toast anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastArrow = function ToastArrow(props: ToastArrow.Props) {
  const scope = React.useContext(PositionerScopeContext)
  if (!scope) {
    throw new Error(
      'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
    )
  }
  return toastPart(scope, 'arrow', props, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ToastArrowState {
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the arrow cannot be centered on the anchor.
   */
  uncentered: boolean
}

export interface ToastArrowProps extends BaseUIComponentProps<'div', ToastArrowState> {}

export namespace ToastArrow {
  export type State = ToastArrowState
  export type Props = ToastArrowProps
}
