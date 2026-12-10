import { DestroyRef, inject, signal } from '@angular/core'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import { injectSsrState } from './ssr'

/** The content's text outside `aria-hidden` elements: what the server and the hydrating render read. */
function contentText(node: Node): string {
  if (node.nodeType === 3) {
    return (node as Text).data
  }
  if (node.nodeType === 1 && (node as Element).getAttribute('aria-hidden') === 'true') {
    return ''
  }
  let text = ''
  for (const child of Array.from(node.childNodes)) {
    text += contentText(child)
  }
  return text
}

/** The Trigger's text, followed by a `MutationObserver` once mounted. */
export function useTriggerText(host: HTMLElement) {
  const ssr = injectSsrState()
  const version = signal(0)
  let last: string | null = null
  const win = host.ownerDocument.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    const observer = new win.MutationObserver(() => {
      if (getClipboardTriggerText(host) !== last) {
        version.update((count) => count + 1)
      }
    })
    observer.observe(host, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ['aria-hidden'],
    })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  return () => {
    void version()
    if (!ssr.mounted()) {
      last = null
      return contentText(host)
    }
    last = getClipboardTriggerText(host)
    return last
  }
}
