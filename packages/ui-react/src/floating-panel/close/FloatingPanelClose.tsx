'use client'
import type * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A button that closes the floating panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelClose = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
).Close as unknown as FloatingPanelClose

export interface FloatingPanelCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', FloatingPanelCloseState> {}

export interface FloatingPanelCloseState {
  /**
   * Whether the button is currently disabled.
   */
  disabled: boolean
}

export interface FloatingPanelClose {
  (componentProps: FloatingPanelCloseProps): React.JSX.Element
}

export namespace FloatingPanelClose {
  export type Props = FloatingPanelCloseProps
  export type State = FloatingPanelCloseState
}
