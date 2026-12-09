import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './FloatingPanelRoot'

/**
 * The area that moves the panel with a pointer, usually its title bar. A double-click on it
 * toggles the maximized stage.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelDragHandle(props: FloatingPanelDragHandleProps): JSX.Element {
  return createComponent(parts.DragHandle, props as never)
}

export interface FloatingPanelDragHandleState {
  /**
   * Whether the panel is being dragged.
   */
  dragging: boolean
  /**
   * Whether the handle starts no drag: `draggable` is false or the panel is maximized.
   */
  disabled: boolean
}

export interface FloatingPanelDragHandleProps extends PartProps<FloatingPanelDragHandleState> {
  [attribute: string]: any
}

export namespace FloatingPanelDragHandle {
  export type State = FloatingPanelDragHandleState
  export type Props = FloatingPanelDragHandleProps
}
