import { createContext, untrack, useContext } from 'solid-js'
import { FloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'
import { useBaseUiId } from '../ids'
import { watchPre } from './effects'

export { FloatingTreeStore }

/** The floating tree a Menu (or any popup that nests) provides to the parts below it. */
export const FloatingTreeContext = createContext<FloatingTreeStore | null>(null)

/** Returns the nearest floating tree, or the external tree when one is given. */
export function useFloatingTree(externalTree?: FloatingTreeStore | undefined) {
  return externalTree ?? useContext(FloatingTreeContext) ?? null
}

export interface FloatingNodeType {
  id: string | undefined
  parentId: string | null
  readonly context?: unknown
}

export interface FloatingNodeContextValue {
  readonly id: string | undefined
}

/** The parent node context for nested floating elements. */
export const FloatingNodeContext = createContext<FloatingNodeContextValue | null>(null)

// The positioning context of each node. A node reads it when asked, so it does not matter which
// of the two registers first: a trigger's node registers after the popup's positioning knows its
// id when a detached trigger mounts later.
const contextsByTree = new WeakMap<object, Map<string, unknown>>()

/** Sets the positioning context of a node of the tree. Returns a function that removes it. */
export function setNodeContext(
  tree: FloatingTreeStore | null | undefined,
  id: string | undefined,
  context: unknown,
) {
  if (!tree || id == null) {
    return undefined
  }
  let contexts = contextsByTree.get(tree.nodesRef)
  if (!contexts) {
    contexts = new Map()
    contextsByTree.set(tree.nodesRef, contexts)
  }
  contexts.set(id, context)
  return () => {
    if (contexts.get(id) === context) {
      contexts.delete(id)
    }
  }
}

/**
 * Returns the parent node id for nested floating elements, if available.
 * Returns `null` for top-level floating elements.
 */
export function useFloatingParentNodeId(): string | null {
  const parent = useContext(FloatingNodeContext)
  return untrack(() => parent?.id) || null
}

/**
 * Like `useFloatingParentNodeId`, but read when called, as the parent node's id can change after
 * setup. React reads it on every render.
 */
export function useFloatingParentNodeIdGetter(): () => string | null {
  const parent = useContext(FloatingNodeContext)
  return () => parent?.id || null
}

/**
 * Registers a node into the tree, returning its id. The node is removed with the owner. The tree
 * is read when this runs, so pass the tree the Root owns as `getTree`.
 */
export function useFloatingNodeId(getTree: () => FloatingTreeStore | null | undefined) {
  const id = useBaseUiId()()
  const parent = useContext(FloatingNodeContext)
  let registeredTree: FloatingTreeStore | null | undefined
  const node: FloatingNodeType = {
    id,
    // Followed below: a Menu's node id lives in its store and can change after setup.
    parentId: untrack(() => parent?.id) || null,
    get context() {
      return registeredTree ? contextsByTree.get(registeredTree.nodesRef)?.get(id) : undefined
    },
  }
  watchPre(
    getTree,
    (tree) => {
      registeredTree = tree
      tree?.addNode(node as any)
      return () => tree?.removeNode(node as any)
    },
    { immediate: true },
  )
  watchPre(
    () => parent?.id || null,
    (parentId) => {
      node.parentId = parentId
    },
  )
  return id
}
