'use client'
import type * as React from 'react'
import { skipNavLinkPrimitive, skipNavLinkTags } from '@hamur/ui-dom/skip-nav-link'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'

/**
 * A link hidden until it is focused that moves the focus to the main content when activated.
 * Renders an `<a>` element.
 */
export const SkipNavLink = createParts(skipNavLinkPrimitive, skipNavLinkTags)
  .Root as unknown as React.ForwardRefExoticComponent<
  Omit<SkipNavLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
>

export interface SkipNavLinkState {
  /**
   * Whether the link is shown: it has focus, or a pointer is pressed on it.
   */
  revealed: boolean
}

export interface SkipNavLinkProps extends BaseUIComponentProps<'a', SkipNavLinkState> {
  /**
   * The `id` of the element that receives focus when it is activated.
   * @default 'main-content'
   */
  targetId?: string | undefined
}

export namespace SkipNavLink {
  export type Props = SkipNavLinkProps
  export type State = SkipNavLinkState
}
