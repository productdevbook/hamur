'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'
import { CascaderItemRowContext } from '../item/CascaderItemContext'

/**
 * Shows whether the item is selected or checked. A press toggles the item with `multiple`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderItemIndicator = withCascaderRoot(
  'ItemIndicator',
  function CascaderItemIndicator(componentProps: CascaderItemIndicator.Props) {
    const row = React.useContext(CascaderItemRowContext)
    const partKey = React.useId()
    return usePart(
      useCascaderInstance(),
      'itemIndicator',
      { ...componentProps, partKey, row } as UsePartProps,
      'span',
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderItemIndicator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CascaderItemIndicatorState {
  /**
   * Whether the item is selected (without `cascade`).
   */
  selected: boolean
  /**
   * Whether the item is checked (with `cascade`).
   */
  checked: boolean
  /**
   * Whether some of the item's descendants are checked, not all (with `cascade`).
   */
  indeterminate: boolean
}

export interface CascaderItemIndicatorProps extends BaseUIComponentProps<
  'span',
  CascaderItemIndicatorState
> {
  /**
   * Whether to keep the indicator in the DOM while the item is neither selected nor checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CascaderItemIndicator {
  export type State = CascaderItemIndicatorState
  export type Props = CascaderItemIndicatorProps
}
