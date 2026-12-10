'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../internals/primitive-popup'
import { hasRenderableChildren } from './utils/isRenderableNode'
import { toastPart, useToastScope } from './scope'

/**
 * A description that describes the toast.
 * Can be used as the default message for the toast when no title is provided.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastDescription = function ToastDescription(props: ToastDescription.Props) {
  const scope = useToastScope()
  const id = `base-ui-${React.useId()}`
  const children = props.children ?? scope.toast.description
  const element = toastPart(scope, 'description', { ...props, id: props.id ?? id, children }, 'p')
  return hasRenderableChildren(element) ? element : null
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastDescription.Props, 'ref'> & React.RefAttributes<HTMLParagraphElement>
>

export interface ToastDescriptionState {
  /**
   * The type of the toast.
   */
  type: string | undefined
}

export interface ToastDescriptionProps extends BaseUIComponentProps<'p', ToastDescriptionState> {}

export namespace ToastDescription {
  export type State = ToastDescriptionState
  export type Props = ToastDescriptionProps
}
