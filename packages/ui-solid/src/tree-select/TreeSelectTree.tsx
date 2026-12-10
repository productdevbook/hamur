import { createComponent, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { defaultItemEquality } from '@hamur/ui-core'
import type { TreeOrientation } from '@hamur/ui-core'
import type { TreeOptions } from '@hamur/ui-dom/tree'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { treeHostOf, useTreeRows } from '../tree/TreeRoot'
import { VirtualizerHostProvider } from '../virtualizer/context'
import { treeSelectApi, useTreeSelectInstance } from './context'

const selectHasInput = (state: { hasInput: boolean }) => state.hasInput
const selectRevision = (state: { revision: number }) => state.revision
const selectItems = (_: unknown, options: TreeOptions) => options.items
const selectEquality = (_: unknown, options: TreeOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality

/**
 * The tree inside the popup, followed by its status region. It takes the value, the expansion
 * and the items from `TreeSelect.Root`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectTree(props: TreeSelectTreeProps): JSX.Element {
  const instance = useTreeSelectInstance()
  const id = useBaseUiId(() => props.id)
  const hasInput = useSelect(instance, selectHasInput)
  const revision = useSelect(instance, selectRevision)
  const isEqual = useSelect(instance, selectEquality)
  const rows = useTreeRows(instance, useSelect(instance, selectItems))
  const { controller } = treeSelectApi(instance)
  const state = createMemo(() => {
    revision()
    const list = rows() as readonly any[]
    const highlighted = controller.getHighlightedValue()
    const index =
      list.length && hasInput() && highlighted !== undefined
        ? list.findIndex((row) => isEqual()(row.value, highlighted))
        : -1
    return {
      collection: list,
      groups: null,
      activeItem: index === -1 ? null : { index, scroll: false },
      columns: null,
    }
  })
  return [
    usePart(
      instance,
      'tree',
      merge(props, {
        get id() {
          return id()
        },
        get children() {
          return createComponent(VirtualizerHostProvider, {
            host: treeHostOf(instance, 'TreeSelect'),
            state,
            get children() {
              return props.children as JSX.Element
            },
          })
        },
      }) as UsePartProps,
      'div',
    ),
    usePart(instance, 'treeStatus', {}, 'div'),
  ] as unknown as JSX.Element
}

export interface TreeSelectTreeState {
  /**
   * Whether the tree select is disabled.
   */
  disabled: boolean
  /**
   * Whether the value cannot change.
   */
  readOnly: boolean
  /**
   * Whether a value is required.
   */
  required: boolean
  /**
   * Whether multiple items can be selected.
   */
  multiple: boolean
  /**
   * Whether checking an item checks its descendants.
   */
  cascade: boolean
  /**
   * The orientation of the tree.
   */
  orientation: TreeOrientation
  /**
   * Whether the tree has no items.
   */
  empty: boolean
  /**
   * Whether a keyboard move is pending (never in a tree select).
   */
  moving: boolean
}

export interface TreeSelectTreeProps
  extends
    PartProps<TreeSelectTreeState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace TreeSelectTree {
  export type State = TreeSelectTreeState
  export type Props = TreeSelectTreeProps
}
