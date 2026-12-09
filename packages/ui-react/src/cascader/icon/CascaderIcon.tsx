'use client'
import type * as React from 'react'
import { CASCADER_ICON } from '@hamur/ui-dom/cascader'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

/**
 * An icon that shows the trigger opens a popup. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderIcon = withCascaderRoot(
  'Icon',
  function CascaderIcon(componentProps: CascaderIcon.Props) {
    const props = { ...componentProps, children: componentProps.children ?? CASCADER_ICON }
    return usePart(useCascaderInstance(), 'icon', props as UsePartProps, 'span')
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderIcon.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CascaderIconState {
  /**
   * Whether the popup is open.
   */
  open: boolean
  /**
   * Whether the cascader is disabled.
   */
  disabled: boolean
}

export interface CascaderIconProps extends BaseUIComponentProps<'span', CascaderIconState> {}

export namespace CascaderIcon {
  export type State = CascaderIconState
  export type Props = CascaderIconProps
}
