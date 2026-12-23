import { keyOf } from './composite'
import { ELEMENT_PREFIX } from './prefix'

const TAG = `${ELEMENT_PREFIX}-inline-completion-key-hint`

/**
 * Renders the inline completion's key description after `control`, behind any other key
 * description, and keeps it in the control's `aria-describedby` while it has a text. Returns the
 * removal.
 */
export function addCompletionHint(control: Element) {
  let hint = control.parentElement?.querySelector(`:scope > ${TAG}`)
  if (!hint) {
    hint = control.ownerDocument.createElement(TAG)
    let previous = control
    while (previous.nextElementSibling?.localName.endsWith('-key-hint'))
      previous = previous.nextElementSibling
    previous.after(hint)
  }
  if (!hint.id) hint.id = keyOf(hint)
  const element = hint
  const write = (shown: boolean) => {
    const current = control.getAttribute('aria-describedby')
    const ids = current?.split(' ').filter(Boolean) ?? []
    if (ids.includes(element.id) === shown) return
    const next = shown ? [...ids, element.id] : ids.filter((id) => id !== element.id)
    if (next.length) control.setAttribute('aria-describedby', next.join(' '))
    else control.removeAttribute('aria-describedby')
  }
  const sync = () => write(!element.hasAttribute('hidden') && Boolean(element.textContent))
  const observer = new MutationObserver(sync)
  observer.observe(control, { attributes: true, attributeFilter: ['aria-describedby'] })
  observer.observe(element, {
    attributes: true,
    attributeFilter: ['hidden'],
    childList: true,
    characterData: true,
    subtree: true,
  })
  sync()
  return () => {
    observer.disconnect()
    write(false)
    element.remove()
  }
}
