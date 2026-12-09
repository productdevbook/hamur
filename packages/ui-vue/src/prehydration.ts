import { h } from 'vue'
import type { VNode } from 'vue'
import { useCSPContext } from './csp-provider'
import { useIsHydrating } from './server'

/**
 * Upstream's `PrehydrationScript`: an inline `<script>` that positions server-rendered markup
 * before the app hydrates (`Tabs.Indicator`, `Slider.Thumb`). It renders on the server and in the
 * hydration render, which takes the executed server script over, and goes once the part has
 * mounted; a client render has none. The `nonce` of the nearest `CSPProvider` goes on it. Call it
 * during setup; the result renders the script, or `null`.
 *
 * Upstream leaves the body out of client bundles (a `browser` condition); the Vue port keeps it,
 * as Vue does not compare a script's `innerHTML` when it hydrates.
 */
export function usePrehydrationScript(script: string): () => VNode | null {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  return () =>
    hydrating.value ? h('script', { '^nonce': csp.value.nonce, innerHTML: script }) : null
}
