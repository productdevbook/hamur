'use client'
import type * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import type { BaseUIComponentProps } from '../../internals/types'
import { popupParts } from '../../internals/primitive-popup'

const parts = popupParts(floatingPanelPrimitive, floatingPanelTags, 'FloatingPanel')

/**
 * The area that moves the panel with a pointer, usually its title bar. A double-click on it
 * toggles the maximized stage.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelDragHandle =
  parts.DragHandle as unknown as React.ForwardRefExoticComponent<
    Omit<FloatingPanelDragHandle.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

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

export interface FloatingPanelDragHandleProps extends BaseUIComponentProps<
  'div',
  FloatingPanelDragHandleState
> {}

export namespace FloatingPanelDragHandle {
  export type State = FloatingPanelDragHandleState
  export type Props = FloatingPanelDragHandleProps
}
