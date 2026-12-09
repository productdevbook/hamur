import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useToolbarItem } from './ToolbarRoot'
import type { ToolbarRootOrientation } from './ToolbarRoot'

/**
 * A link component.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarLink(props: ToolbarLinkProps): JSX.Element {
  return useToolbarItem('link', props, 'a')
}

export interface ToolbarLinkState {
  /**
   * The orientation of the toolbar.
   */
  orientation: ToolbarRootOrientation
}

export interface ToolbarLinkProps
  extends
    PartProps<ToolbarLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ToolbarLink {
  export type State = ToolbarLinkState
  export type Props = ToolbarLinkProps
}
