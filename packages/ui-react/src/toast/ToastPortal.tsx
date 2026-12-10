'use client'
import * as React from 'react'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import { detachedInstance, instanceContext, memo } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { usePortalPart } from '../internals/primitive-popup'
import type { BaseUIComponentProps } from '../internals/primitive-popup'

// Outside a provider the portal still renders, over an instance no toast is added to.
const fallback = memo(detachedInstance)

/**
 * A portal element that moves the viewport to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastPortal = function ToastPortal(props: ToastPortal.Props) {
  const instance = React.useContext(instanceContext(toastPrimitive))
  return usePortalPart(instance ?? fallback(toastPrimitive), props as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ToastPortalState {}

export interface ToastPortalProps extends BaseUIComponentProps<'div', ToastPortalState> {
  /**
   * A parent element to render the portal element into.
   */
  container?:
    | HTMLElement
    | ShadowRoot
    | React.RefObject<HTMLElement | ShadowRoot | null>
    | null
    | undefined
}

export namespace ToastPortal {
  export type State = ToastPortalState
  export type Props = ToastPortalProps
}
