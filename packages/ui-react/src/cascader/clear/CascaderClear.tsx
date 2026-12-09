'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

/**
 * Empties the value. Place it outside the trigger. Renders nothing while the value is empty.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderClear = withCascaderRoot(
  'Clear',
  function CascaderClear(componentProps: CascaderClear.Props) {
    return usePart(
      useCascaderInstance(),
      'clear',
      { ...componentProps, hasChildren: componentProps.children != null } as UsePartProps,
      'button',
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface CascaderClearState {
  /**
   * Whether the cascader is disabled or read-only.
   */
  disabled: boolean
}

export interface CascaderClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CascaderClearState> {}

export namespace CascaderClear {
  export type State = CascaderClearState
  export type Props = CascaderClearProps
}
