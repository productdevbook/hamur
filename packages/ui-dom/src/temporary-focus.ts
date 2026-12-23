import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import { tabbable } from './popups/tabbable'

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

/** The first element inside `container` that Tab reaches and `skip` does not refuse. */
export function getFirstControl(
  container: Element | null | undefined,
  skip?: (element: Element) => boolean,
) {
  if (!container) return null
  return (
    (tabbable(container).find((element) => !skip?.(element)) as HTMLElement | undefined) ?? null
  )
}

/** Focuses the first control inside `container`, else `container` itself. Returns what has focus. */
export function focusFirstControl(container: HTMLElement, skip?: (element: Element) => boolean) {
  const control = getFirstControl(container, skip)
  if (control) {
    control.focus()
    if (isFocused(control)) return control
  }
  return focusWithTabIndex(container) ? container : null
}
