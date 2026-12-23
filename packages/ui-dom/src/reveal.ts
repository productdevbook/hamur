import { ownerWindow } from '@hamur/ui-utils/owner'
import { isUntilFound } from './text-walk'

/** Opening the folds around a node, as the browser's find-in-page does. */

/** Whether `element` hides `child`, one of its children: a summary shows while its details is closed. */
const isClosedDetails = (element: Element, child: Node | null) =>
  element.localName === 'details' &&
  !element.hasAttribute('open') &&
  child !== Array.from(element.children).find((each) => each.localName === 'summary')

/** The folds around `node` up to `root`, itself included, the nearest first. */
export function getFolds(node: Node, root: Element): Element[] {
  const folds: Element[] = []
  let child: Node | null = null
  let current: Node | null = node
  while (current) {
    if (current.nodeType === 1) {
      const element = current as Element
      if (isUntilFound(element) || isClosedDetails(element, child)) folds.push(element)
    }
    if (current === root) break
    child = current
    current = current.parentNode
  }
  return folds
}

/**
 * Opens the folds around `node` up to `root`, the nearest first: a `hidden="until-found"` element
 * gets a bubbling `beforematch` and then loses `hidden`, a closed `<details>` opens. Returns them.
 * An owner that refuses (a canceled open) puts the attribute back after a task and a frame.
 */
export function revealNode(node: Node, root: Element): Element[] {
  const folds = getFolds(node, root)
  for (const fold of folds) {
    if (isUntilFound(fold)) {
      const { Event } = ownerWindow(fold) as unknown as typeof globalThis
      fold.dispatchEvent(new Event('beforematch', { bubbles: true }))
      if (isUntilFound(fold)) fold.removeAttribute('hidden')
    } else {
      fold.setAttribute('open', '')
    }
  }
  return folds
}
