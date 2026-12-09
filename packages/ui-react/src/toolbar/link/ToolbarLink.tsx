'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ToolbarRoot } from '../root/ToolbarRoot'
import { useToolbarItem } from '../root/ToolbarRoot'

/**
 * A link component.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarLink(componentProps: ToolbarLink.Props) {
  return useToolbarItem('link', componentProps, 'a')
}

export interface ToolbarLinkState {
  /**
   * The component orientation.
   */
  orientation: ToolbarRoot.Orientation
}

export interface ToolbarLinkProps extends BaseUIComponentProps<
  'a',
  ToolbarLinkState,
  React.ComponentPropsWithRef<'a'>
> {}

export namespace ToolbarLink {
  export type State = ToolbarLinkState
  export type Props = ToolbarLinkProps
}
