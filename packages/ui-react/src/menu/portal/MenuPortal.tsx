'use client'
import * as React from 'react'
import { menuParts } from '../root/MenuRoot'
import type { BaseUIComponentProps } from '../../internals/types'

const MenuPortalPart = React.forwardRef(function MenuPortalPart(
  props: MenuPortal.Props,
  ref: React.ForwardedRef<HTMLDivElement>,
) {
  return <menuParts.Portal {...props} ref={ref} />
})

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuPortal = MenuPortalPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuPortalState {}

export interface MenuPortalProps extends BaseUIComponentProps<'div', MenuPortalState> {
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

export namespace MenuPortal {
  export type State = MenuPortalState
  export type Props = MenuPortalProps
}
