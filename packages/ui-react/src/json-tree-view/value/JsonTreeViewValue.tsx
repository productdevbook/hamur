'use client'
import * as React from 'react'
import type { JsonTreeViewTextPiece } from '@hamur/ui-dom'
import type { JsonTreeViewType } from '@hamur/ui-core'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelect } from '../../internals/primitive'
import { useTreeInstance, useTreeItemPart, useTreeItemRow } from '../../tree/root/TreeRoot'

export function renderPieces(pieces: readonly JsonTreeViewTextPiece[]): React.ReactNode {
  if (pieces.length === 1 && !pieces[0].match) {
    return pieces[0].text
  }
  return pieces.map((piece, index) =>
    piece.match ? <mark key={index}>{piece.text}</mark> : piece.text,
  )
}

const selectQuery = (_: unknown, options: { query?: string; queryTarget?: string }) =>
  `${options.query}\u0000${options.queryTarget}`

/** A Key or a Value: the text of its Item's node, its query matches in a `mark`. */
export function useJsonTreeViewTextPart(
  slot: 'key' | 'value',
  props: { children?: React.ReactNode },
) {
  const instance = useTreeInstance()
  const row = useTreeItemRow()
  useSelect(instance, selectQuery)
  const api = instance.api as unknown as JsonTreeViewApi
  const node = api.getNode(row.value)
  const children =
    props.children ??
    (node
      ? renderPieces(slot === 'key' ? api.json.getKeyPieces(node) : api.json.getValuePieces(node))
      : null)
  return useTreeItemPart(slot, { ...props, children }, 'bdi')
}

/**
 * The value of the item's node as text: a string with its quotes, numbers, `true`, `null`,
 * `{…}` for a container; matches of the query in a `<mark>`. Renders nothing for a range.
 * Renders a `<bdi>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewValue(
  props: JsonTreeViewValue.Props & React.RefAttributes<HTMLElement>,
) {
  return useJsonTreeViewTextPart('value', props)
}

export interface JsonTreeViewValueState {
  /**
   * The type of the node's value.
   */
  type: JsonTreeViewType
}

export interface JsonTreeViewValueProps extends BaseUIComponentProps<
  'bdi',
  JsonTreeViewValueState
> {}

export namespace JsonTreeViewValue {
  export type State = JsonTreeViewValueState
  export type Props = JsonTreeViewValueProps
}
