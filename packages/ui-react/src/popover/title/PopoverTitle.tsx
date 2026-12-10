'use client'
import type * as React from 'react'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A heading that labels the popover.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export const PopoverTitle = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')
  .Title as unknown as React.ForwardRefExoticComponent<
  Omit<PopoverTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface PopoverTitleState {}

export interface PopoverTitleProps extends BaseUIComponentProps<
  'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
  PopoverTitleState
> {}

export namespace PopoverTitle {
  export type State = PopoverTitleState
  export type Props = PopoverTitleProps
}
