import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'

/** Whether `element` has focus, in a shadow tree too. */
export function isFocused(element: Element) {
  return activeElement(ownerDocument(element)) === element
}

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

/**
 * Focuses `element` without scrolling. One that takes no focus gets a `tabindex="-1"` until it
 * loses the focus; one with a `tabindex` of its own is left as it is. Returns whether it has focus.
 */
export function focusWithTabIndex(element: HTMLElement) {
  element.focus({ preventScroll: true })
  if (isFocused(element)) return true
  if (element.hasAttribute('tabindex')) return false
  const remove = addTemporaryTabIndex(element)
  element.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  if (isFocused(element)) return true
  remove()
  return false
}
