'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart, useSelect } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/primitive-popup'
import type { ToastObject } from './useToastManager'
import { useToastProviderContext } from './provider/ToastProviderContext'

const toastsOf = (state: { toasts: ToastObject<any>[] }) => state.toasts

function Guard({ instance, at }: { instance: AnyInstance; at: string }) {
  return usePart(instance, 'guard', { partKey: at }, 'span')
}

// Reads the high priority toasts out again while the viewport does not hold focus.
function Announcer({ instance }: { instance: AnyInstance }) {
  const children = useSelect(instance, toastsOf)
    .filter((toast) => toast.priority === 'high')
    .map((toast) => (
      <div key={toast.id} role="alert" aria-atomic>
        <div>{toast.title}</div>
        <div>{toast.description}</div>
      </div>
    ))
  return usePart(instance, 'announcer', { children }, 'div')
}

/**
 * A container viewport for toasts.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastViewport = function ToastViewport(props: ToastViewport.Props) {
  const instance = useToastProviderContext()
  const children = (
    <React.Fragment>
      <Guard instance={instance} at="start" />
      {props.children}
      <Guard instance={instance} at="end" />
    </React.Fragment>
  )
  return (
    <React.Fragment>
      <Guard instance={instance} at="before" />
      {usePart(instance, 'viewport', { ...props, children }, 'div')}
      <Announcer instance={instance} />
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ToastViewportState {
  /**
   * Whether toasts are expanded in the viewport.
   */
  expanded: boolean
}

export interface ToastViewportProps extends BaseUIComponentProps<'div', ToastViewportState> {}

export namespace ToastViewport {
  export type State = ToastViewportState
  export type Props = ToastViewportProps
}
