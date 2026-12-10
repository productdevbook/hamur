/* eslint-disable no-bitwise */

export type CompositeMetadata<CustomMetadata> = {
  index: number
} & CustomMetadata

export interface CompositeListRegistration<Metadata> {
  metadata: Metadata | null
  index: number | null
  label: string | null | undefined
  textRef: { current: HTMLElement | null } | undefined
}

export interface CompositeListItem<Metadata> {
  index: number
  element: HTMLElement
  registration: CompositeListRegistration<Metadata>
}

export interface CompositeListContextValue<Metadata> {
  register: (node: Element, registration: CompositeListRegistration<Metadata>) => void
  unregister: (node: Element) => void
  subscribeMapChange: (fn: (map: Map<Element, CompositeMetadata<Metadata>>) => void) => () => void
  nextIndexRef: { current: number }
}

export const DEFAULT_COMPOSITE_LIST_CONTEXT: CompositeListContextValue<any> = {
  register: () => {},
  unregister: () => {},
  subscribeMapChange: () => () => {},
  nextIndexRef: { current: 0 },
}

function getCompositeListSnapshot<Metadata>(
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

function getCommonAncestor(firstNode: Element, lastNode: Element) {
  let ancestor = firstNode.parentElement

  // The `parentElement` walk cannot cross shadow boundaries, so the native `contains` is
  // sufficient here.
  while (ancestor && !ancestor.contains(lastNode)) {
    ancestor = ancestor.parentElement
  }

  return ancestor
}

function hasMovedNode(entries: MutationRecord[]) {
  for (const entry of entries) {
    for (let i = 0; i < entry.removedNodes.length; i += 1) {
      if (entry.removedNodes[i].isConnected) {
        return true
      }
    }
  }

  return false
}

function sortByDocumentPosition(a: Element, b: Element) {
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

export interface CompositeListControllerOptions {
  /** Reads the current `elementsRef`, which the consumer may replace. */
  getElementsRef(): { current: Array<HTMLElement | null> }
  getLabelsRef?(): { current: Array<string | null> } | undefined
  onMapChange?(map: Map<Element, CompositeMetadata<any>>): void
  /**
   * Asks the adapter to call `flushIfDirty` once the DOM updated. A registration can happen
   * inside a render, so it must not read reactive state here.
   */
  requestFlush(): void
}

/**
 * The framework-free part of a composite list. Registers items, assigns each its index in DOM
 * order, copies the elements and labels to the refs, and tells subscribers when the map changed.
 * The adapter calls `mount` when the list mounted, `flushIfDirty` after each requested flush, and
 * `dispose` when it unmounts.
 */
export class CompositeListController {
  readonly nextIndexRef = { current: 0 }

  private listeners = new Set<(map: Map<Element, CompositeMetadata<any>>) => void>()
  private map = new Map<Element, CompositeListRegistration<any>>()
  private isDirty = true
  private items: readonly CompositeListItem<any>[] | null = null
  private mutationObserver: MutationObserver | null = null
  private mounted = false

  constructor(private options: CompositeListControllerOptions) {}

  private scheduleMapUpdate() {
    if (this.isDirty) {
      return
    }
    this.isDirty = true
    this.options.requestFlush()
  }

  register = (node: Element, registration: CompositeListRegistration<any>) => {
    this.map.set(node, registration)
    this.scheduleMapUpdate()
  }

  unregister = (node: Element) => {
    this.map.delete(node)
    this.scheduleMapUpdate()
  }

  subscribeMapChange = (fn: (map: Map<Element, CompositeMetadata<any>>) => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  get context(): CompositeListContextValue<any> {
    return {
      register: this.register,
      unregister: this.unregister,
      subscribeMapChange: this.subscribeMapChange,
      nextIndexRef: this.nextIndexRef,
    }
  }

  mount() {
    this.mounted = true
    if (this.isDirty) {
      this.flush()
    }
  }

  /** The list's owner left the page: registrations wait for the next `mount`. */
  unmount() {
    this.mounted = false
  }

  flushIfDirty() {
    if (this.mounted && this.isDirty) {
      this.flush()
    }
  }

  dispose() {
    this.mutationObserver?.disconnect()
    this.options.getElementsRef().current = []
    const labelsRef = this.options.getLabelsRef?.()
    if (labelsRef) {
      labelsRef.current = []
    }
  }

  private syncRefs(list: readonly CompositeListItem<any>[]) {
    const nextMap = new Map<Element, CompositeMetadata<any>>()
    const elementsRef = this.options.getElementsRef()
    const labelsRef = this.options.getLabelsRef?.()

    elementsRef.current.length = 0
    if (labelsRef) {
      labelsRef.current.length = 0
    }

    list.forEach((item) => {
      nextMap.set(item.element, {
        ...item.registration.metadata,
        index: item.index,
      })

      elementsRef.current[item.index] = item.element

      if (labelsRef) {
        labelsRef.current[item.index] =
          item.registration.label !== undefined
            ? item.registration.label
            : (item.registration.textRef?.current?.textContent ?? item.element.textContent)
      }
    })

    this.nextIndexRef.current = elementsRef.current.length

    return nextMap
  }

  private observe(sortedNodes: HTMLElement[]) {
    this.mutationObserver?.disconnect()
    this.mutationObserver = null

    // A single item can't reorder.
    if (typeof MutationObserver !== 'function' || sortedNodes.length < 2) {
      return
    }

    const observer = new MutationObserver((entries) => {
      // Only verify the order after a move: a node that was removed and later re-added within
      // the same batch. Additions and removals alone can't change the relative order of the
      // remaining items, and items that mount or unmount re-sort through `register`.
      if (!hasMovedNode(entries)) {
        return
      }

      let previousConnectedNode: Element | null = null

      // If any connected node now appears before the previous connected node, wrappers or items
      // moved and the index map needs to be rebuilt.
      for (const node of sortedNodes) {
        if (!node.isConnected) {
          continue
        }

        if (previousConnectedNode && sortByDocumentPosition(previousConnectedNode, node) > 0) {
          observer.disconnect()
          this.scheduleMapUpdate()
          return
        }

        previousConnectedNode = node
      }
    })

    this.mutationObserver = observer

    // A reorder that changes item indexes must invert at least one adjacent pair from the
    // previous sorted order. Observing each pair's common parent catches both direct item moves
    // and ancestor wrapper moves at the boundary.
    const roots = new Set<Element>()
    for (let i = 1; i < sortedNodes.length; i += 1) {
      const root = getCommonAncestor(sortedNodes[i - 1], sortedNodes[i])
      if (root) {
        roots.add(root)
      }
    }

    roots.forEach((root) => observer.observe(root, { childList: true }))
  }

  private flush() {
    const [list, automaticNodes] = getCompositeListSnapshot(this.map)
    const nextMap = this.syncRefs(list)

    const previousItems = this.items
    const changed =
      !previousItems ||
      previousItems.length !== list.length ||
      list.some((item, index) => {
        const previousItem = previousItems[index]
        return (
          item.index !== previousItem.index ||
          item.element !== previousItem.element ||
          item.registration.index !== previousItem.registration.index ||
          item.registration.metadata !== previousItem.registration.metadata
        )
      })

    this.observe(automaticNodes)
    this.items = list
    this.isDirty = false

    if (!changed) {
      return
    }

    this.listeners.forEach((listener) => listener(nextMap))
    this.options.onMapChange?.(nextMap)
  }
}
