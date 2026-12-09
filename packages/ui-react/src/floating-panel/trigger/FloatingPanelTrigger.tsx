'use client'
import type * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { popupParts } from '../../internals/primitive-popup'
import type { FloatingPanelHandle } from '../handle'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A button that opens the floating panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelTrigger = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
).Trigger as unknown as FloatingPanelTrigger

export interface FloatingPanelTrigger {
  <Payload>(
    componentProps: FloatingPanelTriggerProps<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface FloatingPanelTriggerProps<Payload = unknown>
  extends NativeButtonProps, BaseUIComponentProps<'button', FloatingPanelTriggerState> {
  /**
   * A handle to associate the trigger with a floating panel.
   * Can be created with the FloatingPanel.createHandle() method.
   */
  handle?: FloatingPanelHandle<Payload> | undefined
  /**
   * A payload to pass to the floating panel when it is opened.
   */
  payload?: Payload | undefined
  /**
   * ID of the trigger. In addition to being forwarded to the rendered element,
   * it is also used to specify the active trigger for floating panels in controlled mode (with the FloatingPanel.Root `triggerId` prop).
   */
  id?: string | undefined
}

export interface FloatingPanelTriggerState {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
  /**
   * Whether the floating panel is currently open and was opened by this trigger.
   */
  open: boolean
}

export namespace FloatingPanelTrigger {
  export type Props<Payload = unknown> = FloatingPanelTriggerProps<Payload>
  export type State = FloatingPanelTriggerState
}
