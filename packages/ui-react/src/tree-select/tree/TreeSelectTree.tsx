'use client'
import * as React from 'react'
import type { TreeOrientation } from '@hamur/ui-core'
import type { TreeOptions } from '@hamur/ui-dom/tree'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { defaultItemEquality } from '../../internals/itemEquality'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { treeHostOf, useTreeRows } from '../../tree/root/TreeRoot'
import { treeSelectApi, useTreeSelectInstance } from '../root/TreeSelectRoot'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'

const selectHasInput = (state: { hasInput: boolean }) => state.hasInput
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
export function TreeSelectTree(
  componentProps: TreeSelectTree.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { id: idProp, children, ...elementProps } = componentProps
  const instance = useTreeSelectInstance()
  const id = useBaseUiId(idProp)
  const hasInput = useSelect(instance, selectHasInput)
  const rows = useTreeRows(instance, useSelect(instance, selectItems))
  const isEqual = useSelect(instance, selectEquality)
  const { controller } = treeSelectApi(instance)
  const highlightedValue = controller.getHighlightedValue()
  const highlightedIndex =
    rows.length && hasInput && highlightedValue !== undefined
      ? rows.findIndex((row) => isEqual(row.value, highlightedValue))
      : -1
  const virtualizerState = React.useMemo(
    () => ({
      collection: rows,
      groups: null,
      activeItem: highlightedIndex === -1 ? null : { index: highlightedIndex, scroll: false },
      columns: null,
    }),
    [rows, highlightedIndex],
  )

  const element = usePart(
    instance,
    'tree',
    {
      ...elementProps,
      id,
      children: (
        <VirtualizerHostProvider host={treeHostOf(instance, 'TreeSelect')} state={virtualizerState}>
          {children}
        </VirtualizerHostProvider>
      ),
    } as UsePartProps,
    'div',
  )

  return (
    <React.Fragment>
      {element}
      {usePart(instance, 'treeStatus', {}, 'div')}
    </React.Fragment>
  )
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

export interface TreeSelectTreeProps extends BaseUIComponentProps<'div', TreeSelectTreeState> {}

export namespace TreeSelectTree {
  export type State = TreeSelectTreeState
  export type Props = TreeSelectTreeProps
}
