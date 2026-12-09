import { DEFAULT_CSP } from '@hamur/ui-core'
import type { CSPConfig } from '@hamur/ui-core'
import { useInstance, useSelect } from './primitive.svelte'

export type { CSPConfig }

/**
 * The configuration of the nearest `CSPProvider`, the default (`disableStyleElements: false`, no
 * nonce) without one. Read the fields where they are used so they follow the provider's props.
 */
export function useCSPContext(): Readonly<CSPConfig> {
  const instance = useInstance('csp-provider')
  const nonce = instance && useSelect(instance, (_, options) => options.nonce as string | undefined)
  const disable =
    instance && useSelect(instance, (_, options) => options.disableStyleElements as boolean)
  return {
    get nonce() {
      return nonce ? nonce.value : DEFAULT_CSP.nonce
    },
    get disableStyleElements() {
      return disable ? disable.value : DEFAULT_CSP.disableStyleElements
    },
  }
}
