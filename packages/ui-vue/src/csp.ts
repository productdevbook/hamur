import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import { cspProviderPrimitive, resolveCSP } from '@hamur/ui-core/csp'
import type { CSPConfig } from '@hamur/ui-core/csp'
import { injectInstance, useOption } from './primitive'

const selectCSP = (_: unknown, options: CSPConfig): CSPConfig => ({
  nonce: options.nonce,
  disableStyleElements: options.disableStyleElements,
})

/**
 * The configuration of the nearest `CSPProvider`, or the default (no nonce, style elements
 * rendered) without one. A part that renders an inline `<style>` or `<script>` reads it:
 * `nonce` goes on the element (write it as `"^nonce"` in `h()` props: Vue sets a `nonce` prop as a
 * DOM property, which browsers do not show as an attribute), and `disableStyleElements` skips a
 * `<style>`. It is a ref, so a part follows a change of the provider's props.
 */
export function useCSPContext(): ComputedRef<CSPConfig> {
  const instance = injectInstance(cspProviderPrimitive)
  const config = instance ? useOption(instance, selectCSP) : undefined
  return computed(() => resolveCSP(config?.value))
}
