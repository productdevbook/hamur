import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { treePrimitive } from '@hamur/ui-dom/tree'
import type { TreeItemRow } from '@hamur/ui-dom/tree'
import { createPartContext } from '../internals/context'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing Tree.Root (a TreeSelect or JSON Tree View Root's too). */
export const useTreeInstance = () => useRootInstance(treePrimitive, 'Tree')

/** The Item a part is placed in, as an accessor: its key, value, depth and content id. */
const item = createPartContext<() => TreeItemRow>(
  'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
)

export const TreeItemRowContextProvider = item.Context
export const useTreeItemRow = item.use
export const useOptionalTreeItemRow = item.useOptional

/** A part placed in an Item: the tree's instance and the Item's row as its `row` prop. */
export function useTreeItemPart(slot: string, props: object, tag: string): JSX.Element {
  const instance = useTreeInstance()
  const row = useTreeItemRow()
  return usePart(
    instance,
    slot,
    merge(props, {
      key: createUniqueId(),
      get row() {
        return row()
      },
    }) as UsePartProps,
    tag,
  )
}
