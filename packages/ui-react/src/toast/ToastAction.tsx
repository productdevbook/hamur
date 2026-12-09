'use client'
import * as React from 'react'
import { mergeProps } from '@hamur/ui-core/props'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/primitive-popup'
import { hasRenderableChildren } from './utils/isRenderableNode'
import { toastPart, useToastScope } from './scope'

/**
 * Performs an action when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastAction = function ToastAction(props: ToastAction.Props) {
  const scope = useToastScope()
  const action = scope.toast.actionProps
  const merged = action ? mergeProps(props, action as object) : props
  const children = action?.children ?? props.children
  const element = toastPart(scope, 'action', { ...merged, children }, 'button')
  return hasRenderableChildren(element) ? element : null
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastAction.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface ToastActionState {
  /**
   * The type of the toast.
   */
  type: string | undefined
}

export interface ToastActionProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ToastActionState> {}

export namespace ToastAction {
  export type State = ToastActionState
  export type Props = ToastActionProps
}
