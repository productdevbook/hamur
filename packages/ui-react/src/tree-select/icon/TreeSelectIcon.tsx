'use client'
import type * as React from 'react'
import { TREE_SELECT_ICON } from '@hamur/ui-dom/tree-select'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreeSelectInstance } from '../root/TreeSelectRoot'

/**
 * An icon that shows the trigger opens a popup. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectIcon = function TreeSelectIcon(componentProps: TreeSelectIcon.Props) {
  const props =
    'children' in componentProps
      ? componentProps
      : { ...componentProps, children: TREE_SELECT_ICON }
  return usePart(useTreeSelectInstance(), 'icon', props as UsePartProps, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TreeSelectIcon.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface TreeSelectIconState {
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface TreeSelectIconProps extends BaseUIComponentProps<'span', TreeSelectIconState> {}

export namespace TreeSelectIcon {
  export type State = TreeSelectIconState
  export type Props = TreeSelectIconProps
}
