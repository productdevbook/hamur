import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { JsonTreeViewType } from '@hamur/ui-core'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import type { PartProps } from '../internals/Element'
import { useTreeInstance, useTreeItemPart } from '../tree/context'
import { useJsonDerived, useJsonTreeViewItemRow } from './context'

/**
 * The number of members of the item's node: `3 keys` for an object, `2 items` for an array or a
 * range. Renders nothing for a leaf, `{}` and `[]` included.
 * Renders a `<span>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewCount(props: JsonTreeViewCountProps): JSX.Element {
  const row = useJsonTreeViewItemRow()
  const instance = useTreeInstance()
  const api = instance.api as unknown as JsonTreeViewApi
  const text = useJsonDerived(
    instance,
    () => {
      const node = api.getNode(row().value)
      return node ? api.json.getCountText(node) : null
    },
    (state, options) =>
      void [
        state.revision,
        options.value,
        options.sortKeys,
        options.rangeThreshold,
        options.labels,
      ],
  )
  return useTreeItemPart(
    'count',
    merge(props, {
      get children() {
        return props.children ?? text()
      },
    }),
    'span',
  )
}

export interface JsonTreeViewCountState {
  /**
   * The type of the node's value.
   */
  type: JsonTreeViewType
  /**
   * The number of members.
   */
  count: number
}

export interface JsonTreeViewCountProps
  extends
    PartProps<JsonTreeViewCountState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace JsonTreeViewCount {
  export type State = JsonTreeViewCountState
  export type Props = JsonTreeViewCountProps
}
