import { createMemo } from 'solid-js'
import type { JsonTreeViewNode } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { JSX } from '@solidjs/web'
import { createPartContext } from '../internals/context'
import { useSelect } from '../internals/primitive'
import { useOptionalTreeItemRow } from '../tree/context'

export interface JsonTreeViewRootContext {
  /** The Root's children: the row of a node. */
  readonly template: () => (node: JsonTreeViewNode) => JSX.Element
  readonly virtualized: () => boolean
}

const root = createPartContext<JsonTreeViewRootContext>(
  'Base UI: JsonTreeViewRootContext is missing. JsonTreeView parts must be placed within ' +
    '<JsonTreeView.Root>.',
)

export const JsonTreeViewRootContextProvider = root.Context
export const useJsonTreeViewRootContext = root.use

/** The Item a JSON Tree View part is placed in, as Tree's row accessor. */
export function useJsonTreeViewItemRow() {
  useJsonTreeViewRootContext()
  const row = useOptionalTreeItemRow()
  if (!row) {
    throw new Error(
      'Base UI: JsonTreeViewItemContext is missing. JsonTreeView item parts must be placed within ' +
        '<JsonTreeView.Item>.',
    )
  }
  return row
}

/**
 * `compute` again after each change of what `track` reads of the instance. `track` runs on every
 * change of the instance, so it reads and computes nothing.
 */
export function useJsonDerived<T>(
  instance: AnyInstance,
  compute: (state: any, options: any) => T,
  track: (state: any, options: any) => unknown,
): () => T {
  const stamp = useSelect(instance, (state, options) => [track(state, options)])
  return createMemo(() => {
    stamp()
    return compute(instance.state, instance.options)
  })
}
