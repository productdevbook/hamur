'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { ToastObject } from './useToastManager'

/** The provider and the toast a `Toast.Root` or a `Toast.Positioner` renders. */
export interface ToastScope {
  instance: AnyInstance
  toast: ToastObject<any>
}

export const ToastScopeContext = React.createContext<ToastScope | null>(null)
export const PositionerScopeContext = React.createContext<ToastScope | null>(null)

export function useToastScope() {
  const scope = React.useContext(ToastScopeContext)
  if (!scope) {
    throw new Error(
      'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
    )
  }
  return scope
}

/** A part of one toast: its slot keyed by the toast's id. */
export const toastPart = (scope: ToastScope, slot: string, props: object, tag: string) =>
  usePart(
    scope.instance,
    slot,
    { ...(props as UsePartProps), toast: scope.toast, partKey: scope.toast.id },
    tag,
  )
