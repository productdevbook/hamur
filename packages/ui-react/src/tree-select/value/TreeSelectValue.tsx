'use client'
import type * as React from 'react'
import { isTreeSelectEmpty, treeSelectValueText } from '@hamur/ui-dom/tree-select'
import { treeValueOf } from '@hamur/ui-dom/tree'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreeSelectInstance } from '../root/TreeSelectRoot'

const selectValue = (state: any, options: any) => treeValueOf(state, options)

/**
 * The text of the selected value: the item's label, or the labels joined in `multiple`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectValue = function TreeSelectValue(componentProps: TreeSelectValue.Props) {
  const instance = useTreeSelectInstance()
  const value = useSelect(instance, selectValue)
  const text = useSelect(instance, treeSelectValueText)
  const empty = useSelect(instance, isTreeSelectEmpty)
  const { children, placeholder } = componentProps
  let content: React.ReactNode
  if (typeof children === 'function') {
    content = children(value)
  } else if (children != null) {
    content = children
  } else {
    content = empty ? placeholder : text
  }
  return usePart(
    instance,
    'value',
    { ...componentProps, children: content } as UsePartProps,
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<TreeSelectValue.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface TreeSelectValueState {
  /**
   * Whether no value is selected, so the placeholder shows.
   */
  placeholder: boolean
}

export interface TreeSelectValueProps extends Omit<
  BaseUIComponentProps<'span', TreeSelectValueState>,
  'children'
> {
  /**
   * What to show for the value instead of the item labels: a node, or a function of the value.
   */
  children?: React.ReactNode | ((value: any) => React.ReactNode)
  /**
   * What to show while no value is selected.
   */
  placeholder?: React.ReactNode
}

export namespace TreeSelectValue {
  export type State = TreeSelectValueState
  export type Props = TreeSelectValueProps
}
