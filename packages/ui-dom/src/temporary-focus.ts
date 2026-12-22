import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'

/** Lets `element` take focus until it loses it; returns the removal, for one that never got it. */
export function addTemporaryTabIndex(element: HTMLElement): () => void {
  element.setAttribute('tabindex', '-1')
  const remove = () => {
    element.removeEventListener('blur', remove)
    element.removeAttribute('tabindex')
  }
  element.addEventListener('blur', remove)
  return remove
}

export function isFocused(element: Element) {
  return activeElement(ownerDocument(element)) === element
}

/**
 * Focuses `element` without scrolling to it, with a temporary `tabindex` when it cannot take focus
 * by itself. Returns whether it has the focus.
 */
export function focusTemporarily(element: HTMLElement): boolean {
  element.focus({ preventScroll: true })
  if (isFocused(element)) return true
  if (element.hasAttribute('tabindex')) return false
  const remove = addTemporaryTabIndex(element)
  element.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  if (isFocused(element)) return true
  remove()
  return false
}
