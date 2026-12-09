import { getContext, setContext } from 'svelte'
import { FloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'
import { useBaseUiId } from './internals.svelte'
import { watchPre } from './effects.svelte'

export { FloatingTreeStore }

export interface FloatingNodeType {
  id: string | undefined
  parentId: string | null
  readonly context?: unknown
}

interface FloatingNodeContext {
  readonly id: string | undefined
}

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

const FloatingNodeKey = Symbol('FloatingNode')
const FloatingTreeKey = Symbol('FloatingTree')

/**
 * Returns the parent node id for nested floating elements, if available.
 * Returns `null` for top-level floating elements.
 */
export function useFloatingParentNodeId(): string | null {
  return getContext<FloatingNodeContext | undefined>(FloatingNodeKey)?.id || null
}

/**
 * Like `useFloatingParentNodeId`, but read when called, as the parent node's id can change after
 * setup (a Menu's does when its trigger registers). React reads it on every render.
 */
export function useFloatingParentNodeIdGetter(): () => string | null {
  const parent = getContext<FloatingNodeContext | undefined>(FloatingNodeKey)
  return () => parent?.id || null
}

/** Returns the nearest floating tree, or the external tree when one is given. */
export function useFloatingTree(externalTree?: FloatingTreeStore | undefined) {
  return externalTree ?? getContext<FloatingTreeStore | undefined>(FloatingTreeKey) ?? null
}

/** Provides a tree to the parts below the calling component. */
export function provideFloatingTree(tree: FloatingTreeStore) {
  setContext(FloatingTreeKey, tree)
}

/** Provides the parent node context for nested floating elements. */
export function provideFloatingNode(getId: () => string | undefined) {
  setContext<FloatingNodeContext>(FloatingNodeKey, {
    get id() {
      return getId()
    },
  })
}

/**
 * Registers a node into the tree, returning its id. The node is removed with the component. The
 * tree is read when this runs, so pass the tree the Root owns as `getTree`.
 */
export function useFloatingNodeId(getTree: () => FloatingTreeStore | null | undefined) {
  const id = useBaseUiId().value
  // Read reactively: the parent node's id can change after this node is set up, as a Menu's does
  // when its trigger registers.
  const parent = getContext<FloatingNodeContext | undefined>(FloatingNodeKey)
  let registeredTree: FloatingTreeStore | null | undefined
  const node: FloatingNodeType = {
    id,
    parentId: parent?.id || null,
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
