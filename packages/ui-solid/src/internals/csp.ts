import { useContext } from 'solid-js'
import { DEFAULT_CSP, cspProviderPrimitive } from '@hamur/ui-core'
import type { CSPConfig } from '@hamur/ui-core'
import { instanceContext, useSelect } from './primitive'

const Context = instanceContext(cspProviderPrimitive)

/**
 * The configuration of the nearest `CSPProvider`, or the default (no nonce, style elements
 * rendered) without one. It is an accessor, so a configuration that changes is read where it is
 * used.
 */
export function useCSPContext(): () => CSPConfig {
  const instance = useContext(Context)
  if (!instance) return () => DEFAULT_CSP
  const nonce = useSelect(instance, (_, options) => options.nonce)
  const disableStyleElements = useSelect(instance, (_, options) => options.disableStyleElements)
  return () => ({ nonce: nonce(), disableStyleElements: disableStyleElements() })
}
