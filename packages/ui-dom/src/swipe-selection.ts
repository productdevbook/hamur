import { isElement } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'

function isTextSelectionControl(target: Element): target is HTMLInputElement | HTMLTextAreaElement {
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
}

function hasExpandedSelectionWithinTarget(selection: Selection, target: Element): boolean {
  const anchorElement = isElement(selection.anchorNode)
    ? selection.anchorNode
    : selection.anchorNode?.parentElement
  const focusElement = isElement(selection.focusNode)
    ? selection.focusNode
    : selection.focusNode?.parentElement

  return (
    selection.containsNode(target, true) ||
    contains(target, anchorElement) ||
    contains(target, focusElement)
  )
}

/** Whether a text selection (in an input or in the page) touches `rootElement`. */
export function shouldIgnoreSwipeForTextSelection(
  doc: Document,
  rootElement: HTMLElement,
): boolean {
  const activeEl = activeElement(doc)
  if (activeEl && contains(rootElement, activeEl) && isTextSelectionControl(activeEl)) {
    const { selectionStart, selectionEnd } = activeEl
    if (selectionStart != null && selectionEnd != null && selectionStart < selectionEnd) {
      return true
    }
  }

  const selection = doc.getSelection?.()
  if (!selection || selection.isCollapsed) {
    return false
  }

  return hasExpandedSelectionWithinTarget(selection, rootElement)
}

/** Clears a text selection that began or ends inside `element` when a pointer swipe starts. */
export function clearSelectionWithin(element: HTMLElement | null) {
  const doc = ownerDocument(element)
  const selection = doc.getSelection?.()
  if (!selection || selection.isCollapsed) {
    return
  }

  const anchorElement = isElement(selection.anchorNode)
    ? selection.anchorNode
    : selection.anchorNode?.parentElement
  const focusElement = isElement(selection.focusNode)
    ? selection.focusNode
    : selection.focusNode?.parentElement

  if (!contains(element, anchorElement) && !contains(element, focusElement)) {
    return
  }

  selection.removeAllRanges()
}
