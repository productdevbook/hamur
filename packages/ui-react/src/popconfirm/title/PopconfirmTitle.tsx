'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A heading that labels the popconfirm.
 * Renders an `<h2>` element.
 */
export const PopconfirmTitle = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')
  .Title as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface PopconfirmTitleState {}

export interface PopconfirmTitleProps extends BaseUIComponentProps<
  'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
  PopconfirmTitleState
> {}

export namespace PopconfirmTitle {
  export type State = PopconfirmTitleState
  export type Props = PopconfirmTitleProps
}
