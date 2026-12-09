'use client'
import * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/primitive-popup'
import { toastPart, useToastScope } from './scope'

/**
 * Closes the toast when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastClose = function ToastClose(props: ToastClose.Props) {
  return toastPart(useToastScope(), 'close', props, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastClose.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface ToastCloseState {
  /**
   * The type of the toast.
   */
  type: string | undefined
}

export interface ToastCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ToastCloseState> {}

export namespace ToastClose {
  export type State = ToastCloseState
  export type Props = ToastCloseProps
}
