import { computed, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import { DEFAULT_CSP } from '@hamur/ui-core'
import type { CSPConfig } from '@hamur/ui-core'
import { cspProviderPrimitive } from '@hamur/ui-core/csp'
import { tokenOf } from './primitive'

export type { CSPConfig }

const DEFAULT = computed<CSPConfig>(() => DEFAULT_CSP)

/** The CSP configuration of the nearest provider, the default (`disableStyleElements: false`) without one. */
export function injectCSP(): Signal<CSPConfig> {
  const root = inject(tokenOf(cspProviderPrimitive), { optional: true })
  return root
    ? computed(() => {
        const { nonce, disableStyleElements } = (root.options?.() ?? DEFAULT_CSP) as CSPConfig
        return { nonce, disableStyleElements }
      })
    : DEFAULT
}
