import { ELEMENT_PREFIX } from './prefix'

const CSP = `${ELEMENT_PREFIX}-csp-provider`

type CSPElement = HTMLElement & { nonce?: string; disableStyleElements?: boolean }

/** A part's rules just before its element, so in its document or shadow root. */
export function styleBefore(element: Element, host: Element, css: string): () => void {
  const csp = host.closest(CSP) as CSPElement | null
  const before = element.previousElementSibling
  const adopted = before?.localName === 'style' && before.textContent === css ? before : null
  const style = adopted ?? element.ownerDocument.createElement('style')
  if (!adopted && !csp?.disableStyleElements) {
    if (csp?.nonce) style.setAttribute('nonce', csp.nonce)
    style.textContent = css
    element.before(style)
  }
  return () => style.remove()
}
