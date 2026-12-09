'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../internals/primitive-popup'
import { toastPart, useToastScope } from './scope'

/**
 * A container for the contents of a toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastContent = function ToastContent(props: ToastContent.Props) {
  return toastPart(useToastScope(), 'content', props, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ToastContentState {
  /**
   * Whether the toast viewport is expanded.
   */
  expanded: boolean
  /**
   * Whether the toast is behind the frontmost toast in the stack.
   */
  behind: boolean
}

export interface ToastContentProps extends BaseUIComponentProps<'div', ToastContentState> {}

export namespace ToastContent {
  export type State = ToastContentState
  export type Props = ToastContentProps
}
