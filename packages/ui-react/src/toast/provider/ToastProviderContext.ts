'use client'
import * as React from 'react'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import { instanceContext } from '../../internals/primitive'

/** The nearest `Toast.Provider`'s instance; its `state` holds the toasts. */
export function useToastProviderContext() {
  const instance = React.useContext(instanceContext(toastPrimitive))
  if (!instance) {
    throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
  }
  return instance
}
