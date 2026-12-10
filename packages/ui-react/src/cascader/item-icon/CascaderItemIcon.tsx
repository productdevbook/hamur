'use client'
import * as React from 'react'
import { CASCADER_ITEM_ICON } from '@hamur/ui-dom/cascader'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'
import { CascaderItemRowContext } from '../item/CascaderItemContext'

/**
 * A parent's chevron, rendered for parents only. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderItemIcon = withCascaderRoot(
  'ItemIcon',
  function CascaderItemIcon(componentProps: CascaderItemIcon.Props) {
    const row = React.useContext(CascaderItemRowContext)
    const partKey = React.useId()
    return usePart(
      useCascaderInstance(),
      'itemIcon',
      {
        ...componentProps,
        partKey,
        row,
        children: componentProps.children ?? CASCADER_ITEM_ICON,
      } as UsePartProps,
      'span',
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderItemIcon.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CascaderItemIconState {
  /**
   * Whether the item's column is shown.
   */
  expanded: boolean
  /**
   * Whether the item's children are loading.
   */
  loading: boolean
  /**
   * Whether loading the item's children failed.
   */
  loadError: boolean
}

export interface CascaderItemIconProps extends BaseUIComponentProps<
  'span',
  CascaderItemIconState
> {}

export namespace CascaderItemIcon {
  export type State = CascaderItemIconState
  export type Props = CascaderItemIconProps
}
