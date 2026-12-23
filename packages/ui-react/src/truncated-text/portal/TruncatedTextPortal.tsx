'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'
import { parts } from '../parts'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 */
export const TruncatedTextPortal = parts.Portal as unknown as React.ForwardRefExoticComponent<
  Omit<TruncatedTextPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TruncatedTextPortalState {}

export interface TruncatedTextPortalProps extends BaseUIComponentProps<
  'div',
  TruncatedTextPortalState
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

export namespace TruncatedTextPortal {
  export type State = TruncatedTextPortalState
  export type Props = TruncatedTextPortalProps
}
