'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A portal element that moves the tour's layers and popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourPortal = tourParts.Portal as unknown as React.ForwardRefExoticComponent<
  Omit<TourPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TourPortalState {}

export interface TourPortalProps extends BaseUIComponentProps<'div', TourPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the tour is closed.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into. Step selectors are resolved in its root
   * node, a document or a shadow root.
   */
  container?:
    | HTMLElement
    | ShadowRoot
    | React.RefObject<HTMLElement | ShadowRoot | null>
    | null
    | undefined
}

export namespace TourPortal {
  export type State = TourPortalState
  export type Props = TourPortalProps
}
