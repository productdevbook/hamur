'use client'
import * as React from 'react'
import { cspProviderPrimitive } from '@hamur/ui-core/csp'
import type { CSPConfig } from '@hamur/ui-core/csp'
import { detachedInstance, instanceContext, memo, useSelect } from '../primitive'

export interface CSPContextValue extends CSPConfig {}

/** The instance of the nearest CSPProvider, `null` without one. */
export const CSPContext = instanceContext(cspProviderPrimitive)

// Read when no provider is above: never written, so it holds the descriptors' defaults.
const fallback = memo(detachedInstance)
const selectNonce = (_: unknown, options: CSPConfig) => options.nonce
const selectDisableStyleElements = (_: unknown, options: CSPConfig) => options.disableStyleElements

export function useCSPContext(): CSPContextValue {
  const instance = React.useContext(CSPContext) ?? fallback(cspProviderPrimitive)
  return {
    nonce: useSelect(instance, selectNonce),
    disableStyleElements: useSelect(instance, selectDisableStyleElements),
  }
}
