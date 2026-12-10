'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreeSelectInstance } from '../root/TreeSelectRoot'

/**
 * Empties the value. Place it outside the trigger.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectClear = function TreeSelectClear(componentProps: TreeSelectClear.Props) {
  return usePart(
    useTreeSelectInstance(),
    'clear',
    { ...componentProps, hasChildren: componentProps.children != null } as UsePartProps,
    'button',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<TreeSelectClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TreeSelectClearState {
  /**
   * Whether the tree select is disabled or read-only.
   */
  disabled: boolean
}

export interface TreeSelectClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TreeSelectClearState> {}

export namespace TreeSelectClear {
  export type State = TreeSelectClearState
  export type Props = TreeSelectClearProps
}
