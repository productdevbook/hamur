/* eslint-disable no-bitwise */
import type { CompositeListItem, CompositeListRegistration } from './compositeList'

export function getCompositeListSnapshot<Metadata>(
  map: Map<Element, CompositeListRegistration<Metadata>>,
) {
  const reservedIndices = new Set<number>()
  const items: CompositeListItem<Metadata>[] = []
  const automaticItems: CompositeListItem<Metadata>[] = []

  map.forEach((registration, node) => {
    if (!node.isConnected) {
      return
    }

    const index = registration.index
    const item = {
      index: index ?? -1,
      element: node as HTMLElement,
      registration,
    }

    if (index === null) {
      automaticItems.push(item)
    } else if (index >= 0) {
      reservedIndices.add(index)
      items.push(item)
    }
  })

  let nextAutomaticIndex = 0
  automaticItems.sort((a, b) => sortByDocumentPosition(a.element, b.element))

  automaticItems.forEach((item) => {
    while (reservedIndices.has(nextAutomaticIndex)) {
      nextAutomaticIndex += 1
    }

    item.index = nextAutomaticIndex
    items.push(item)
    nextAutomaticIndex += 1
  })

  if (reservedIndices.size > 0) {
    items.sort((a, b) => a.index - b.index)
  }

  return [items, automaticItems.map((item) => item.element)] as const
}

export function getCommonAncestor(firstNode: Element, lastNode: Element) {
  let ancestor = firstNode.parentElement

  // The `parentElement` walk cannot cross shadow boundaries, so the native `contains` is
  // sufficient here.
  while (ancestor && !ancestor.contains(lastNode)) {
    ancestor = ancestor.parentElement
  }

  return ancestor
}

export function hasMovedNode(entries: MutationRecord[]) {
  for (const entry of entries) {
    for (let i = 0; i < entry.removedNodes.length; i += 1) {
      if (entry.removedNodes[i].isConnected) {
        return true
      }
    }
  }

  return false
}

export function sortByDocumentPosition(a: Element, b: Element) {
  // Adjacent siblings are the common case for lists that are already in order, and
  // `compareDocumentPosition` scans siblings from the parent's first child, so sorting a long flat
  // list would otherwise be quadratic.
  if (a.nextElementSibling === b) {
    return -1
  }
  if (b.nextElementSibling === a) {
    return 1
  }
  // `DOCUMENT_POSITION_CONTAINED_BY` is always reported alongside `FOLLOWING`, and `CONTAINS`
  // alongside `PRECEDING`, so testing `FOLLOWING` alone orders siblings and nested items alike.
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}
