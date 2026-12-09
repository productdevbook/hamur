import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { JsonTreeViewType } from '@hamur/ui-core'
import type { JsonTreeViewTextPiece } from '@hamur/ui-dom'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import type { PartProps } from '../internals/Element'
import { useTreeInstance, useTreeItemPart } from '../tree/context'
import { useJsonDerived, useJsonTreeViewItemRow } from './context'

/** The pieces of a Key's or Value's text, the matched ones in a `<mark>`. */
export function renderPieces(pieces: readonly JsonTreeViewTextPiece[]): JSX.Element {
  if (pieces.length === 1 && !pieces[0].match) {
    return pieces[0].text
  }
  return pieces.map((piece) => (piece.match ? <mark>{piece.text}</mark> : piece.text))
}

/** A Key or a Value: the text of its Item's node, its query matches in a `mark`. */
export function useJsonTreeViewTextPart(
  slot: 'key' | 'value',
  props: { children?: unknown },
): JSX.Element {
  const row = useJsonTreeViewItemRow()
  const instance = useTreeInstance()
  const api = instance.api as unknown as JsonTreeViewApi
  const pieces = useJsonDerived(
    instance,
    () => {
      const node = api.getNode(row().value)
      if (!node) return null
      return slot === 'key' ? api.json.getKeyPieces(node) : api.json.getValuePieces(node)
    },
    (state, options) =>
      void [state.revision, options.value, options.query, options.queryTarget, options.sortKeys],
  )
  return useTreeItemPart(
    slot,
    merge(props, {
      get children() {
        const text = pieces()
        return props.children ?? (text ? renderPieces(text) : null)
      },
    }),
    'bdi',
  )
}

/**
 * The value of the item's node as text: a string with its quotes, numbers, `true`, `null`,
 * `{…}` for a container; matches of the query in a `<mark>`. Renders nothing for a range.
 * Renders a `<bdi>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewValue(props: JsonTreeViewValueProps): JSX.Element {
  return useJsonTreeViewTextPart('value', props)
}

export interface JsonTreeViewValueState {
  /**
   * The type of the node's value.
   */
  type: JsonTreeViewType
}

export interface JsonTreeViewValueProps
  extends
    PartProps<JsonTreeViewValueState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace JsonTreeViewValue {
  export type State = JsonTreeViewValueState
  export type Props = JsonTreeViewValueProps
}
