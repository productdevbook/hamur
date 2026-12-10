import { DestroyRef, effect, inject } from '@angular/core'
import { injectCSP } from './csp'
import { injectSsrState, markAdded } from './ssr'

/**
 * Upstream's `PrehydrationScript`: an inline `<script>`, rendered on the server only, that runs from
 * the server HTML before the application hydrates (`Tabs.Indicator` and `Slider.Thumb` place
 * themselves with it). It carries the nearest `CSPProvider`'s `nonce`. The client renders none: the
 * server's is taken out before hydration (it is a node the template does not have, see `ssr.ts`),
 * by when it has run.
 */
export function createPrehydrationScript(
  document: Document,
  script: string,
  nonce: string | undefined,
): HTMLScriptElement {
  const element = markAdded(document.createElement('script'))
  if (nonce !== undefined) {
    element.setAttribute('nonce', nonce)
  }
  element.textContent = script
  return element
}

/**
 * Renders a pre-hydration script (`createPrehydrationScript`) right after `host` on the server
 * while `enabled` is true. A function `script` is read in the effect, once the inputs are bound.
 * Call from a constructor.
 */
export function usePrehydrationScript(
  host: Element,
  script: string | (() => string),
  enabled: () => boolean,
) {
  if (!injectSsrState().server) {
    return
  }
  const csp = injectCSP()
  let element: HTMLScriptElement | undefined
  const remove = () => {
    element?.parentNode?.removeChild(element)
    element = undefined
  }
  effect(() => {
    const { nonce } = csp()
    remove()
    const parent = host.parentNode
    if (!enabled() || !parent) {
      return
    }
    const text = typeof script === 'function' ? script() : script
    element = createPrehydrationScript(host.ownerDocument, text, nonce)
    parent.insertBefore(element, host.nextSibling)
  })
  inject(DestroyRef).onDestroy(remove)
}
