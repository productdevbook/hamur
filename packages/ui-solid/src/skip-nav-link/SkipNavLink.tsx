import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SkipNavLinkState as CoreSkipNavLinkState } from '@hamur/ui-core'
import { skipNavLinkPrimitive, skipNavLinkTags } from '@hamur/ui-dom/skip-nav-link'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(skipNavLinkPrimitive, skipNavLinkTags)

/**
 * A link hidden until it is focused that moves the focus to the main content when activated.
 * Renders an `<a>` element.
 */
export function SkipNavLink(props: SkipNavLinkProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface SkipNavLinkState extends CoreSkipNavLinkState {}

export interface SkipNavLinkProps
  extends
    PartProps<SkipNavLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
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
