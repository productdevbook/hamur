'use client'
import * as React from 'react'
import type { JsonTreeViewType } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useJsonTreeViewTextPart } from '../value/JsonTreeViewValue'

/**
 * The key of the item's node: an object key as it is, an array index, or a range's label;
 * matches of the query in a `<mark>`. Renders nothing for a keyless node.
 * Renders a `<bdi>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewKey(props: JsonTreeViewKey.Props & React.RefAttributes<HTMLElement>) {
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

export interface JsonTreeViewKeyProps extends BaseUIComponentProps<'bdi', JsonTreeViewKeyState> {}

export namespace JsonTreeViewKey {
  export type State = JsonTreeViewKeyState
  export type Props = JsonTreeViewKeyProps
}
