'use client'
import type * as React from 'react'
import { tooltipPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export const TooltipPortal = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip')
  .Portal as unknown as React.ForwardRefExoticComponent<
  Omit<TooltipPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TooltipPortalState {}

export interface TooltipPortalProps extends BaseUIComponentProps<'div', TooltipPortalState> {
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

export namespace TooltipPortal {
  export type State = TooltipPortalState
  export type Props = TooltipPortalProps
}
