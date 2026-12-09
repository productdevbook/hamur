import { DestroyRef, inject, signal } from '@angular/core'

/** The text of a host's content, followed by a `MutationObserver`; the server reads it as well. */
export function useTextContent(host: HTMLElement) {
  const version = signal(0)
  const win = host.ownerDocument.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    const observer = new win.MutationObserver(() => version.update((count) => count + 1))
    observer.observe(host, { childList: true, characterData: true, subtree: true })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  return () => {
    void version()
    return host.textContent
  }
}

/** Whether the template gave the host content of its own, read once on the first call. */
export function useOwnContent(host: HTMLElement) {
  let own: boolean | undefined
  return () => {
    own ??= host.childNodes.length > 0
    return own
  }
}
