'use client'
import type * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelPortal = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
).Portal as unknown as FloatingPanelPortal

export interface FloatingPanelPortalState {}

export interface FloatingPanelPortalProps extends BaseUIComponentProps<
  'div',
  FloatingPanelPortalState
> {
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

export interface FloatingPanelPortal {
  (
    componentProps: FloatingPanelPortalProps & React.RefAttributes<HTMLDivElement>,
  ): React.JSX.Element | null
}

export namespace FloatingPanelPortal {
  export type Props = FloatingPanelPortalProps
  export type State = FloatingPanelPortalState
}
