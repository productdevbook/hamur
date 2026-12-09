'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 */
export const PopconfirmPortal = anchoredPopupParts(
  popconfirmPrimitive,
  popconfirmTags,
  'Popconfirm',
).Portal as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopconfirmPortalState {}

export interface PopconfirmPortalProps extends BaseUIComponentProps<'div', PopconfirmPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into.
   */
  container?:
    | HTMLElement
    | ShadowRoot
    | React.RefObject<HTMLElement | ShadowRoot | null>
    | null
    | undefined
}

export namespace PopconfirmPortal {
  export type State = PopconfirmPortalState
  export type Props = PopconfirmPortalProps
}
