'use client'
import * as React from 'react'
import { usePart } from '../internals/primitive'
import type { BaseUIComponentProps, TransitionStatus } from '../internals/primitive-popup'
import type { ToastObject as ToastObjectType } from './useToastManager'
import { useToastProviderContext } from './provider/ToastProviderContext'
import { ToastScopeContext } from './scope'

/**
 * Groups all parts of an individual toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastRoot = function ToastRoot(componentProps: ToastRoot.Props) {
  const { toast, ...props } = componentProps
  const instance = useToastProviderContext()
  const scope = React.useMemo(() => ({ instance, toast }), [instance, toast])
  const element = usePart(instance, 'toast', { ...props, toast, partKey: toast.id }, 'div')
  return <ToastScopeContext.Provider value={scope}>{element}</ToastScopeContext.Provider>
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type ToastRootToastObject<Data extends object = any> = ToastObjectType<Data>

export interface ToastRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the toasts in the viewport are expanded.
   */
  expanded: boolean
  /**
   * Whether the toast was limited because the toast limit was exceeded.
   */
  limited: boolean
  /**
   * The type of the toast.
   */
  type: string | undefined
  /**
   * Whether the toast is being swiped.
   */
  swiping: boolean
  /**
   * The direction the toast is being swiped.
   */
  swipeDirection: 'up' | 'down' | 'left' | 'right' | undefined
}

export interface ToastRootProps extends BaseUIComponentProps<'div', ToastRootState> {
  /**
   * The toast to render.
   */
  toast: ToastRootToastObject<any>
  /**
   * Direction(s) in which the toast can be swiped to dismiss.
   * @default ['down', 'right']
   */
  swipeDirection?:
    | 'up'
    | 'down'
    | 'left'
    | 'right'
    | ('up' | 'down' | 'left' | 'right')[]
    | undefined
}

export namespace ToastRoot {
  export type ToastObject<Data extends object = any> = ToastRootToastObject<Data>
  export type State = ToastRootState
  export type Props = ToastRootProps
}
