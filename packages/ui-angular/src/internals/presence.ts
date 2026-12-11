import { DestroyRef, effect, inject, untracked } from '@angular/core'
import { hostAnchors } from './hostAnchors'
import { injectSsrState, markPlaceholder, unmarkPlaceholder } from './ssr'

/**
 * Keeps `host` in the document only while `present()` is true, for a part that renders nothing in
 * some states. The host is taken out of the DOM and put back at the same place, next to a comment
 * that stays behind (`<!--name-->`; upstream has none). The element and its template content are
 * created even when it is never shown. Call from an injection context. With `whenHidden`, the
 * comment is written only once the host is first taken out, so a host that stays shown leaves none.
 */
export function useHostPresence(
  host: HTMLElement,
  present: () => boolean,
  name: string,
  { whenHidden = false }: { whenHidden?: boolean } = {},
) {
  let placeholder: Comment | null = null
  injectSsrState().claimHost(host)
  effect(() => {
    const isPresent = present()
    untracked(() => {
      if (!placeholder) {
        if (whenHidden && isPresent) {
          return
        }
        if (!host.parentNode) {
          return
        }
        placeholder = host.ownerDocument.createComment(name)
        markPlaceholder(placeholder, host)
        host.parentNode.insertBefore(placeholder, host)
        hostAnchors.set(host, placeholder)
      }
      if (isPresent) {
        if (!host.isConnected || host.parentNode !== placeholder.parentNode) {
          placeholder.parentNode?.insertBefore(host, placeholder.nextSibling)
        }
      } else if (host.parentNode) {
        host.remove()
      }
    })
  })
  inject(DestroyRef).onDestroy(() => {
    if (!placeholder) return
    placeholder.remove()
    unmarkPlaceholder(placeholder)
    hostAnchors.delete(host)
  })
}
