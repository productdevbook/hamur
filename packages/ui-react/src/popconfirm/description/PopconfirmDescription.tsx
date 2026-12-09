'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A paragraph that describes what the confirmed action does.
 * Renders a `<p>` element.
 */
export const PopconfirmDescription = anchoredPopupParts(
  popconfirmPrimitive,
  popconfirmTags,
  'Popconfirm',
).Description as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmDescription.Props, 'ref'> & React.RefAttributes<HTMLParagraphElement>
>

export interface PopconfirmDescriptionState {}

export interface PopconfirmDescriptionProps extends BaseUIComponentProps<
  'p',
  PopconfirmDescriptionState
> {}

export namespace PopconfirmDescription {
  export type State = PopconfirmDescriptionState
  export type Props = PopconfirmDescriptionProps
}
