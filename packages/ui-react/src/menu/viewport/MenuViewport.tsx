'use client'
import type * as React from 'react'
import { menuParts } from '../root/MenuRoot'
import type { BaseUIComponentProps } from '../../internals/types'

const MenuViewportPart = menuParts.Viewport

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger, and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuViewport = MenuViewportPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuViewportState {
  /**
   * The activation direction of the transitioned content.
   */
  activationDirection: string | undefined
  /**
   * Whether the viewport is currently transitioning between contents.
   */
  transitioning: boolean
  /**
   * Present if animations should be instant.
   */
  instant: 'dismiss' | 'click' | 'group' | 'trigger-change' | undefined
}

export interface MenuViewportProps extends BaseUIComponentProps<'div', MenuViewportState> {
  /**
   * The content to render inside the transition container.
   */
  children?: React.ReactNode
}

export namespace MenuViewport {
  export type Props = MenuViewportProps
  export type State = MenuViewportState
}
