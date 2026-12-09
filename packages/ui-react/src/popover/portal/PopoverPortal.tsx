'use client'
import type * as React from 'react'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export const PopoverPortal = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')
  .Portal as unknown as React.ForwardRefExoticComponent<
  Omit<PopoverPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopoverPortalState {}

export interface PopoverPortalProps extends BaseUIComponentProps<'div', PopoverPortalState> {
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

export namespace PopoverPortal {
  export type State = PopoverPortalState
  export type Props = PopoverPortalProps
}
