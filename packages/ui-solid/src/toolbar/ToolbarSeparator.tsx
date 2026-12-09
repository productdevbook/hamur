import type { JSX } from '@solidjs/web'
import type { SeparatorOrientation } from '@hamur/ui-core'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { SeparatorProps, SeparatorState } from '../separator'
import { useToolbarInstance } from './ToolbarRoot'

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarSeparator(props: ToolbarSeparatorProps): JSX.Element {
  return usePart(useToolbarInstance(), 'separator', props as UsePartProps, 'div')
}

export interface ToolbarSeparatorState extends SeparatorState {}

export interface ToolbarSeparatorProps extends SeparatorProps {
  orientation?: SeparatorOrientation | undefined
}

export namespace ToolbarSeparator {
  export type State = ToolbarSeparatorState
  export type Props = ToolbarSeparatorProps
}
