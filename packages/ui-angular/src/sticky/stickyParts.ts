import { DestroyRef, ElementRef, inject, untracked } from '@angular/core'
import { STICKY_CSS } from '@hamur/ui-core'
import { injectCSP } from '../internals/csp'
import { useInlineStyle } from '../internals/inlineStyle'
import type { PartHooks } from '../internals/primitive'

/** The focus rule in the document, and in the element's shadow root, which the document's does not reach. */
export function injectSticky(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const csp = injectCSP()
  let style: HTMLStyleElement | undefined
  useInlineStyle({ css: STICKY_CSS, element: host, beforeOnServer: true })
  inject(DestroyRef).onDestroy(() => style?.remove())
  return {
    bound(_instance, element) {
      const root = element.getRootNode()
      const { nonce, disableStyleElements } = untracked(csp)
      if (!('host' in root) || disableStyleElements) return
      style = element.ownerDocument.createElement('style')
      if (nonce !== undefined) style.setAttribute('nonce', nonce)
      style.textContent = STICKY_CSS
      ;(root as ShadowRoot).append(style)
    },
  }
}
