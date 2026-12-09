'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 */
export const SpotlightPortal = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Portal as unknown as React.ForwardRefExoticComponent<
  Omit<SpotlightPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SpotlightPortalState {}

export interface SpotlightPortalProps extends BaseUIComponentProps<'div', SpotlightPortalState> {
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

export namespace SpotlightPortal {
  export type State = SpotlightPortalState
  export type Props = SpotlightPortalProps
}
