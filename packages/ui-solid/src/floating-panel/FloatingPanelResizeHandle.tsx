import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FloatingPanelResizeHandlePosition } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { parts } from './FloatingPanelRoot'

/**
 * An edge or a corner that resizes the panel with a pointer, the opposite side anchored. Hidden
 * from assistive technology: Alt with the arrow keys resizes the focused Popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelResizeHandle(props: FloatingPanelResizeHandleProps): JSX.Element {
  return createComponent(parts.ResizeHandle, props as never)
}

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

export interface FloatingPanelResizeHandleProps extends PartProps<FloatingPanelResizeHandleState> {
  /**
   * The edge or corner the handle resizes from, physical.
   */
  position: FloatingPanelResizeHandlePosition
  [attribute: string]: any
}

export namespace FloatingPanelResizeHandle {
  export type State = FloatingPanelResizeHandleState
  export type Props = FloatingPanelResizeHandleProps
}
