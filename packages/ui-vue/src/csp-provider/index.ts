import { cspProviderPrimitive } from '@hamur/ui-core/csp'
import type { CSPConfig } from '@hamur/ui-core/csp'
import { createProvider } from '../primitive'
import { useCSPContext } from '../csp'

export type { CSPConfig }

export { useCSPContext }

/**
 * Provides a default Content Security Policy (CSP) configuration for Base UI components that
 * require inline `<style>` or `<script>` tags. An inner provider replaces an outer one as a whole;
 * the two are not merged.
 *
 * Documentation: [Base UI CSP Provider](https://base-ui.com/react/utils/csp-provider)
 */
export const CSPProvider = /* @__PURE__ */ createProvider(cspProviderPrimitive)
