/**
 * The `data-current` container of a popup viewport whose host element is the author's own: the
 * container adopts the host's children, is replaced by a fresh one when the content `key`
 * changes, and has `data-starting-style` while the transition starts (the `current` container of
 * the React viewport). `connect` starts adopting what the host renders afterwards; it returns the
 * release.
 */
export function createViewportHost(host: HTMLElement, key: string) {
  const create = () => {
    const element = host.ownerDocument.createElement('div')
    element.setAttribute('data-current', '')
    return element
  }
  let current = create()
  let renderedKey = key
  let adopting = false
  const adopt = () => {
    adopting = true
    for (const node of Array.from(host.childNodes)) {
      if (node !== current && !(node instanceof Element && node.hasAttribute('data-previous'))) {
        current.appendChild(node)
      }
    }
    if (current.parentNode !== host) host.appendChild(current)
    adopting = false
  }
  const observer = new MutationObserver(() => adopting || adopt())
  return {
    connect() {
      adopt()
      observer.observe(host, { childList: true })
      return () => observer.disconnect()
    },
    update(next: string, starting: boolean) {
      adopting = true
      if (next !== renderedKey) {
        renderedKey = next
        const replacement = create()
        for (const node of Array.from(current.childNodes)) replacement.appendChild(node)
        current.replaceWith(replacement)
        current = replacement
      }
      current.toggleAttribute('data-starting-style', starting)
      adopting = false
    },
  }
}
