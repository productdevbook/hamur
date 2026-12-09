'use client'
import type * as React from 'react'
import type { Orientation } from '../../internals/types'
import type { Separator, SeparatorState } from '../../separator'
import { toolbarParts } from '../root/ToolbarRoot'

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export const ToolbarSeparator = toolbarParts.Separator as unknown as (
  props: ToolbarSeparator.Props & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export interface ToolbarSeparatorState extends SeparatorState {}

export interface ToolbarSeparatorProps extends Separator.Props {
  /**
   * The orientation of the separator. Defaults to the opposite of the toolbar's
   * orientation, so a horizontal toolbar renders vertical separators.
   */
  orientation?: Orientation | undefined
}

export namespace ToolbarSeparator {
  export type State = ToolbarSeparatorState
  export type Props = ToolbarSeparatorProps
}
