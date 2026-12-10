'use client'
import type * as React from 'react'
import type { FloatingPanelResizeHandlePosition } from '@hamur/ui-core'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import type { BaseUIComponentProps } from '../../internals/types'
import { popupParts } from '../../internals/primitive-popup'

const parts = popupParts(floatingPanelPrimitive, floatingPanelTags, 'FloatingPanel')

/**
 * An edge or a corner that resizes the panel with a pointer, the opposite side anchored. Hidden
 * from assistive technology: Alt with the arrow keys resizes the focused Popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelResizeHandle =
  parts.ResizeHandle as unknown as React.ForwardRefExoticComponent<
    Omit<FloatingPanelResizeHandle.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface FloatingPanelResizeHandleState {
  /**
   * The edge or corner the handle resizes from, physical.
   */
  position: FloatingPanelResizeHandlePosition
  /**
   * Whether this handle is resizing the panel.
   */
  resizing: boolean
  /**
   * Whether the handle starts no resize: `resizable` is false or the stage is not `normal`.
   */
  disabled: boolean
}

export interface FloatingPanelResizeHandleProps extends BaseUIComponentProps<
  'div',
  FloatingPanelResizeHandleState
> {
  /**
   * The edge or corner the handle resizes from, physical.
   */
  position: FloatingPanelResizeHandlePosition
}

export namespace FloatingPanelResizeHandle {
  export type State = FloatingPanelResizeHandleState
  export type Props = FloatingPanelResizeHandleProps
}
