'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../internals/primitive-popup'
import { hasRenderableChildren } from './utils/isRenderableNode'
import { toastPart, useToastScope } from './scope'

/**
 * A title that labels the toast.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastTitle = function ToastTitle(props: ToastTitle.Props) {
  const scope = useToastScope()
  const id = `base-ui-${React.useId()}`
  const children = props.children ?? scope.toast.title
  const element = toastPart(scope, 'title', { ...props, id: props.id ?? id, children }, 'h2')
  return hasRenderableChildren(element) ? element : null
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface ToastTitleState {
  /**
   * The type of the toast.
   */
  type: string | undefined
}

export interface ToastTitleProps extends BaseUIComponentProps<'h2', ToastTitleState> {}

export namespace ToastTitle {
  export type State = ToastTitleState
  export type Props = ToastTitleProps
}
