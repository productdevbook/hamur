import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'

/** Whether `element` has focus, in a shadow tree too. */
export function isFocused(element: HTMLElement) {
  return activeElement(ownerDocument(element)) === element
}

/**
 * Focuses `element` without scrolling. One that takes no focus gets a `tabindex="-1"` until it
 * loses the focus; one with a `tabindex` of its own is left as it is. Returns whether it has focus.
 */
export function focusWithTabIndex(element: HTMLElement) {
  element.focus({ preventScroll: true })
  if (isFocused(element)) return true
  if (element.hasAttribute('tabindex')) return false
  element.setAttribute('tabindex', '-1')
  element.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  if (!isFocused(element)) {
    element.removeAttribute('tabindex')
    return false
  }
  element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true })
  return true
}
