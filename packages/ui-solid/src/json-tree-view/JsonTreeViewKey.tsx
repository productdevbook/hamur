import type { JSX } from '@solidjs/web'
import type { JsonTreeViewType } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useJsonTreeViewTextPart } from './JsonTreeViewValue'

/**
 * The key of the item's node: an object key as it is, an array index, or a range's label;
 * matches of the query in a `<mark>`. Renders nothing for a keyless node.
 * Renders a `<bdi>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewKey(props: JsonTreeViewKeyProps): JSX.Element {
  return useJsonTreeViewTextPart('key', props)
}

export interface JsonTreeViewKeyState {
  /**
   * The type of the node's value.
   */
  type: JsonTreeViewType
  /**
   * The index of an array member, `null` otherwise.
   */
  index: number | null
}

export interface JsonTreeViewKeyProps
  extends
    PartProps<JsonTreeViewKeyState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace JsonTreeViewKey {
  export type State = JsonTreeViewKeyState
  export type Props = JsonTreeViewKeyProps
}
