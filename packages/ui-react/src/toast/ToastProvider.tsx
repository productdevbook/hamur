'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import type { ToastRuntime } from '@hamur/ui-dom/toast'
import { createProvider } from '../internals/primitive'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import type { ToastManager } from './createToastManager'
import { useToastProviderContext } from './provider/ToastProviderContext'

const Root = createProvider(toastPrimitive)
const renderer = { flushSync: ReactDOM.flushSync }

// Before the children, so their layout effects add toasts under the committed `limit`; a
// render that never commits changes neither `timeout` nor `limit`.
function Commit({ timeout, limit, toastManager }: ToastProviderProps) {
  const instance = useToastProviderContext()
  const runtime = () => instance.api as unknown as ToastRuntime
  useIsoLayoutEffect(
    () => runtime().commit({ timeout, limit, toastManager }),
    [instance, timeout, limit, toastManager],
  )
  useIsoLayoutEffect(() => () => runtime().retire(), [instance])
  return null
}

/**
 * Provides a context for creating and managing toasts.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastProvider: React.FC<ToastProvider.Props> = function ToastProvider(props) {
  const { children, ...options } = props
  return (
    <Root {...options} renderer={renderer}>
      <Commit {...options} />
      {children}
    </Root>
  )
}

export interface ToastProviderState {}

export interface ToastProviderProps {
  children?: React.ReactNode
  /**
   * The default amount of time (in ms) before a toast is auto dismissed.
   * A value of `0` will prevent the toast from being dismissed automatically.
   * @default 5000
   */
  timeout?: number | undefined
  /**
   * The maximum number of toasts that can be displayed at once.
   * When the limit is exceeded, the oldest toasts are marked as `limited` (via the `data-limited`
   * attribute) rather than removed, so they can be hidden or animated out.
   * @default 3
   */
  limit?: number | undefined
  /**
   * A global manager for toasts to use outside of a React component.
   */
  toastManager?: ToastManager | undefined
}

export namespace ToastProvider {
  export type State = ToastProviderState
  export type Props = ToastProviderProps
}
