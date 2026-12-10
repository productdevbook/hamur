'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { selectParts } from '../root/SelectRoot'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectPortal = selectParts.Portal as unknown as React.ForwardRefExoticComponent<
  Omit<SelectPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SelectPortalState {}

export interface SelectPortalProps extends BaseUIComponentProps<'div', SelectPortalState> {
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

export namespace SelectPortal {
  export type State = SelectPortalState
  export type Props = SelectPortalProps
}
