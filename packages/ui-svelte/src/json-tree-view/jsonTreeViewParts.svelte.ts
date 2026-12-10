import { getContext, onDestroy, setContext } from 'svelte'
import type { Snippet } from 'svelte'
import type { JsonTreeViewNode } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { TreeNameCheck, checkJsonTreeViewParts } from '@hamur/ui-dom'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import { useDirection } from '../internals/direction.svelte'
import { useIdScope } from '../internals/internals.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { provideInstance, useSelect } from '../internals/primitive.svelte'
import { requireRoot, requireRow, useTreeHost, useTreeItemRow } from '../tree/treeParts.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const templateKey = Symbol('JsonTreeViewTemplate')

export interface JsonTreeViewTemplate {
  /** The Root's children: the row of a node. */
  readonly template: Snippet<[JsonTreeViewNode]> | undefined
  readonly virtualized: boolean
}

export const provideTemplate = (template: JsonTreeViewTemplate) => setContext(templateKey, template)
export const useTemplate = () => getContext<JsonTreeViewTemplate>(templateKey)

/** What the nodes and the rows read changes with this: the revision, the expansion, the value and the query. */
const versionOf = (state: any, options: any) => [
  state.revision,
  state.expanded,
  options.value,
  options.query,
  options.queryTarget,
  options.sortKeys,
  options.rangeThreshold,
  options.labels,
]

export const useJsonVersion = (instance: AnyInstance) => useSelect(instance, versionOf)

/** The Root's `direction` and the base of the descriptions' ids: the Root's `id`, or one made here. */
export function useJsonTreeViewRootOptions(uid: string, rest: () => Props) {
  useIdScope(uid)
  const direction = useDirection()
  return () => ({
    direction: direction.value,
    baseId: (rest().id as string | undefined) ?? `base-ui-${uid}`,
  })
}

/** The tree the parts find is this instance; the name check and the keys run as Tree's do. */
export function useJsonTreeViewRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  provideInstance(instance, 'tree')
  const api = instance.api as unknown as JsonTreeViewApi
  const check = new TreeNameCheck()
  onDestroy(() => check.dispose())
  $effect(() => check.check(restProps()['aria-labelledby'] ?? restProps()['aria-label']))
  useTreeHost(instance, 'JsonTreeView', () => api.json.getTreeParams().items)
  attachRootAfterParts(instance)
  return restProps
}

/** An Item is Tree's: its node's id is its value, and it is not rendered without a node. */
export function useJsonTreeViewItem(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked & { readonly present: boolean } {
  const tree = useTreeItemRow(slotProps, rest, uid, (props) => props.node?.id)
  $effect(() => checkJsonTreeViewParts({ part: 'Item', value: slotProps().node }))
  return {
    ...tree,
    get present() {
      return slotProps().node != null
    },
  }
}

/** The api of the enclosing JSON Tree View and the node of the Item a Key, Value or Count is in. */
export function useJsonNode() {
  const instance = requireRoot()
  const row = requireRow()
  const api = instance.api as unknown as JsonTreeViewApi
  const version = useJsonVersion(instance)
  return {
    api,
    get node() {
      void version.value
      return api.getNode(row.row.value)
    },
  }
}
