import { InjectionToken, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import { FloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'
import { createBaseUiId } from './ids'
import { watchPre } from './effects'

export { FloatingTreeStore }

export interface FloatingNodeType {
  id: string | undefined
  parentId: string | null
  context?: unknown
}

/** The tree a root provides to its parts. A signal, as a Menu's tree is replaced when a detached trigger registers. */
export const FLOATING_TREE = new InjectionToken<Signal<FloatingTreeStore | null | undefined>>(
  'BaseUiFloatingTree',
)

/** The parent node a positioner provides to the popups below it. Read when asked: the id can change after setup. */
export interface FloatingNodeContext {
  readonly id: string | undefined
}
export const FLOATING_NODE = new InjectionToken<FloatingNodeContext>('BaseUiFloatingNode')

// The positioning context of each node. A node reads it when asked, so it does not matter which of
// the two registers first.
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

/** The nearest tree, read when called (tracked inside an effect or computed). */
export function injectFloatingTree(
  externalTree?: FloatingTreeStore | undefined,
): () => FloatingTreeStore | null {
  const context = inject(FLOATING_TREE, { optional: true })
  return () => externalTree ?? context?.() ?? null
}

/** The parent node id, read when called: a Menu's id is set after its trigger registers. */
export function injectFloatingParentNodeId(): () => string | null {
  const parent = inject(FLOATING_NODE, { optional: true })
  return () => parent?.id || null
}

/**
 * Registers a node into the tree, returning its id. The node is removed with the directive. The
 * tree is read when it changes, so pass the tree the root owns as `getTree`.
 */
export function useFloatingNodeId(getTree: () => FloatingTreeStore | null | undefined) {
  const id = createBaseUiId()
  const parent = inject(FLOATING_NODE, { optional: true, skipSelf: true })
  let registeredTree: FloatingTreeStore | null | undefined
  const node: FloatingNodeType = {
    id,
    parentId: parent?.id || null,
    get context() {
      return registeredTree ? contextsByTree.get(registeredTree.nodesRef)?.get(id) : undefined
    },
    // A popup runtime writes the context itself, as React's does on the node.
    set context(value: unknown) {
      setNodeContext(registeredTree, id, value)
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
    // A detached trigger's id can arrive between the constructor and the first effect run.
    { immediate: true },
  )
  return id
}
