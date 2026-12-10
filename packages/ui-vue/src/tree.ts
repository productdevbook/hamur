import { inject, provide, useId, watch } from 'vue'
import type { InjectionKey } from 'vue'
import { defineComponent } from 'vue'
import { FloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'

export { FloatingTreeStore }

export interface FloatingNodeType {
  id: string | undefined
  parentId: string | null
}

const FloatingNodeKey: InjectionKey<FloatingNodeType> = Symbol('FloatingNode')
const FloatingTreeKey: InjectionKey<FloatingTreeStore> = Symbol('FloatingTree')

/**
 * Returns the parent node id for nested floating elements, if available.
 * Returns `null` for top-level floating elements.
 */
export function useFloatingParentNodeId(): string | null {
  return inject(FloatingNodeKey, null)?.id || null
}

/**
 * Like `useFloatingParentNodeId`, but read when called, as the parent node's id can change after
 * setup (a Menu's does when its trigger registers). React reads it on every render.
 */
export function useFloatingParentNodeIdGetter(): () => string | null {
  const parent = inject(FloatingNodeKey, null)
  return () => parent?.id || null
}

/** Returns the nearest floating tree, or the external tree when one is given. */
export function useFloatingTree(externalTree?: FloatingTreeStore | undefined) {
  return externalTree ?? inject(FloatingTreeKey, null)
}

/** Provides a tree to the parts below the calling component. */
export function provideFloatingTree(tree: FloatingTreeStore) {
  provide(FloatingTreeKey, tree)
}

/**
 * Registers a node into the tree, returning its id. The node is removed with the component. The
 * tree is read when this runs, so pass the tree the Root owns as `getTree`.
 */
export function useFloatingNodeId(getTree: () => FloatingTreeStore | null | undefined) {
  const id = `base-ui-${useId()}`
  // Read lazily: the parent node's id can change after this node is set up, as a Menu's does
  // when its trigger registers.
  const parent = inject(FloatingNodeKey, null)
  const node: FloatingNodeType = { id, parentId: parent?.id || null }
  watch(
    getTree,
    (tree, _, onCleanup) => {
      tree?.addNode(node)
      onCleanup(() => tree?.removeNode(node))
    },
    { immediate: true, flush: 'sync' },
  )
  watch(
    () => parent?.id || null,
    (parentId) => {
      node.parentId = parentId
    },
    { flush: 'sync' },
  )
  return id
}

/** Provides the parent node context for nested floating elements. */
export const FloatingNode = /* @__PURE__ */ defineComponent({
  name: 'FloatingNode',
  props: { id: { type: String, default: undefined } },
  setup(props, { slots }) {
    const parentId = useFloatingParentNodeId()
    provide(FloatingNodeKey, {
      get id() {
        return props.id
      },
      parentId,
    })
    return () => slots.default?.()
  },
})
