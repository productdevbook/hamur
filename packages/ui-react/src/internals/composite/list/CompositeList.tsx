'use client'
import * as React from 'react'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import {
  getCommonAncestor,
  getCompositeListSnapshot,
  hasMovedNode,
  sortByDocumentPosition,
} from '@hamur/ui-dom/popups/compositeOrder'
import type { CompositeListItem } from '@hamur/ui-dom/popups/compositeList'
import { CompositeListContext } from './CompositeListContext'
import type { CompositeListRegistration } from './CompositeListContext'

export type CompositeMetadata<CustomMetadata> = {
  index: number
} & CustomMetadata

/**
 * Provides context for a list of items in a composite component.
 */
export function CompositeList<Metadata>(props: CompositeList.Props<Metadata>) {
  const { children, elementsRef, labelsRef, onMapChange: onMapChangeProp } = props

  const onMapChange = useStableCallback(onMapChangeProp)

  const [, setMapTick] = React.useState(0)

  const listeners = useRefWithInit(createListeners).current
  const map = useRefWithInit(createMap<Metadata>).current
  const nextIndexRef = React.useRef(0)
  const isDirtyRef = React.useRef(true)
  const itemsRef = React.useRef<readonly CompositeListItem<Metadata>[] | null>(null)
  const mutationObserverRef = React.useRef<MutationObserver | null>(null)

  // Item effects can run without their parent rendering. Schedule one synchronous
  // parent update for the whole commit so refs are rebuilt before paint and while
  // the originating React event is still inside `act()` in tests.
  const scheduleMapUpdate = useStableCallback(() => {
    if (isDirtyRef.current) {
      return
    }

    isDirtyRef.current = true
    setMapTick((tick) => tick + 1)
  })

  const register = useStableCallback(
    (node: Element, registration: CompositeListRegistration<Metadata>) => {
      map.set(node, registration)
      scheduleMapUpdate()
    },
  )

  const unregister = useStableCallback((node: Element) => {
    map.delete(node)
    scheduleMapUpdate()
  })

  const syncRefs = useStableCallback((items: readonly CompositeListItem<Metadata>[]) => {
    const nextMap = new Map<Element, CompositeMetadata<Metadata>>()

    elementsRef.current.length = 0
    if (labelsRef) {
      labelsRef.current.length = 0
    }

    items.forEach((item) => {
      nextMap.set(item.element, {
        ...(item.registration.metadata ?? ({} as Metadata)),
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

    nextIndexRef.current = elementsRef.current.length

    return nextMap
  })

  function observe(sortedNodes: HTMLElement[]) {
    mutationObserverRef.current?.disconnect()
    mutationObserverRef.current = null

    // A single item can't reorder.
    if (typeof MutationObserver !== 'function' || sortedNodes.length < 2) {
      return
    }

    const mutationObserver = new MutationObserver((entries) => {
      // Only verify the order after a move: a node that was removed and later
      // re-added within the same batch. Additions and removals alone can't
      // change the relative order of the remaining items, and items that mount
      // or unmount re-sort through `register`/`unregister`.
      if (!hasMovedNode(entries)) {
        return
      }

      let previousConnectedNode: Element | null = null

      // If any connected node now appears before the previous connected node,
      // wrappers/items moved and the index map needs to be rebuilt.
      for (const node of sortedNodes) {
        if (!node.isConnected) {
          continue
        }

        if (previousConnectedNode && sortByDocumentPosition(previousConnectedNode, node) > 0) {
          mutationObserver.disconnect()
          scheduleMapUpdate()
          return
        }

        previousConnectedNode = node
      }
    })

    mutationObserverRef.current = mutationObserver

    // A reorder that changes item indexes must invert at least one adjacent pair
    // from the previous sorted order. Observing each pair's common parent catches
    // both direct item moves and ancestor wrapper moves at the boundary.
    const roots = new Set<Element>()
    for (let i = 1; i < sortedNodes.length; i += 1) {
      const root = getCommonAncestor(sortedNodes[i - 1], sortedNodes[i])
      if (root) {
        roots.add(root)
      }
    }

    roots.forEach((root) => mutationObserver.observe(root, { childList: true }))
  }

  const flush = useStableCallback(() => {
    const [items, automaticNodes] = getCompositeListSnapshot(map)
    const nextMap = syncRefs(items)

    const previousItems = itemsRef.current
    const changed =
      !previousItems ||
      previousItems.length !== items.length ||
      items.some((item, index) => {
        const previousItem = previousItems[index]
        return (
          item.index !== previousItem.index ||
          item.element !== previousItem.element ||
          item.registration.index !== previousItem.registration.index ||
          item.registration.metadata !== previousItem.registration.metadata
        )
      })

    observe(automaticNodes)
    itemsRef.current = items
    isDirtyRef.current = false

    if (!changed) {
      return
    }

    listeners.forEach((listener) => listener(nextMap))
    onMapChange(nextMap)
  })

  useIsoLayoutEffect(() => {
    // Re-copy the last committed snapshot when the ref objects change or Strict Mode replays
    // effects without reattaching callback refs.
    if (!isDirtyRef.current && itemsRef.current) {
      syncRefs(itemsRef.current)
    }

    return () => {
      elementsRef.current = []
      if (labelsRef) {
        labelsRef.current = []
      }
    }
  }, [elementsRef, labelsRef, syncRefs])

  useIsoLayoutEffect(() => {
    if (isDirtyRef.current) {
      flush()
    }
  })

  useIsoLayoutEffect(() => {
    return () => {
      mutationObserverRef.current?.disconnect()
      // React 18 Strict Mode replays effects without replaying callback refs.
      // Mark the retained map dirty so the replay rebuilds refs and observation.
      isDirtyRef.current = true
    }
  }, [])

  const subscribeMapChange = useStableCallback((fn) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  })

  const contextValue = React.useMemo(
    () => ({ register, unregister, subscribeMapChange, nextIndexRef }),
    [register, unregister, subscribeMapChange, nextIndexRef],
  )

  return (
    <CompositeListContext.Provider value={contextValue}>{children}</CompositeListContext.Provider>
  )
}

function createMap<Metadata>() {
  return new Map<Element, CompositeListRegistration<Metadata>>()
}

function createListeners() {
  return new Set<Function>()
}

export interface CompositeListState {}

export interface CompositeListProps<Metadata> {
  children: React.ReactNode
  /**
   * A ref to the list of HTML elements, ordered by their index.
   * Explicit indexes can leave empty slots in the array.
   * `useListNavigation`'s `listRef` prop.
   */
  elementsRef: React.RefObject<Array<HTMLElement | null>>
  /**
   * A ref to the list of element labels, ordered by their index.
   * `useTypeahead`'s `listRef` prop.
   */
  labelsRef?: React.RefObject<Array<string | null>> | undefined
  onMapChange?: ((newMap: Map<Element, CompositeMetadata<Metadata>>) => void) | undefined
}

export namespace CompositeList {
  export type State = CompositeListState
  export type Props<Metadata> = CompositeListProps<Metadata>
}
