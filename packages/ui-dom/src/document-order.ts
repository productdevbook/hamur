const follows = (a: Element, b: Element) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

/**
 * The elements of `list`, in document order already, with the ones of `added` in their places. What
 * was added at either end is not compared with the rest.
 */
export function mergeInDocumentOrder<T extends Element>(list: T[], added: T[]): T[] {
  added.sort((a, b) => (follows(a, b) ? -1 : 1))
  if (added.length === 0) return list
  if (list.length === 0 || follows(list[list.length - 1], added[0])) return list.concat(added)
  if (follows(added[added.length - 1], list[0])) return added.concat(list)
  const all = list.concat(added)
  all.sort((a, b) => (follows(a, b) ? -1 : 1))
  return all
}

export function watchItemMoves(root: HTMLElement, onMove: () => void) {
  const Observer = root.ownerDocument.defaultView?.MutationObserver
  if (!Observer) return
  const observer = new Observer((records) => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (node.nodeType === 1 && root.contains(node)) {
          onMove()
          return
        }
      }
    }
  })
  observer.observe(root, { childList: true, subtree: true })
  return () => observer.disconnect()
}
