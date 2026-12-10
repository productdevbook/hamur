'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import type { PopconfirmHandle } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

const Trigger = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm').Trigger

// Popover's hover props are not Popconfirm's (row 5); React would write them to the element.
function PopconfirmTriggerPart({
  openOnHover: _openOnHover,
  delay: _delay,
  closeDelay: _closeDelay,
  ...props
}: Record<string, unknown>) {
  return <Trigger {...props} />
}

/**
 * A button that opens the popconfirm when pressed.
 * Renders a `<button>` element.
 */
export const PopconfirmTrigger = PopconfirmTriggerPart as unknown as PopconfirmTrigger

export interface PopconfirmTrigger {
  <Payload>(
    componentProps: PopconfirmTriggerProps<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface PopconfirmTriggerState {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
  /**
   * Whether the popconfirm is currently open and was opened by this trigger.
   */
  open: boolean
}

export type PopconfirmTriggerProps<Payload = unknown> = NativeButtonProps &
  BaseUIComponentProps<'button', PopconfirmTriggerState> & {
    /**
     * Whether the component renders a native `<button>` element when replacing it
     * via the `render` prop.
     * Set to `false` if the rendered element is not a button (e.g. `<div>`).
     * @default true
     */
    nativeButton?: boolean | undefined
    /**
     * A handle to associate the trigger with a popconfirm.
     */
    handle?: PopconfirmHandle<Payload> | undefined
    /**
     * A payload to pass to the popconfirm when it is opened.
     */
    payload?: Payload | undefined
    /**
     * ID of the trigger. In addition to being forwarded to the rendered element,
     * it is also used to specify the active trigger for the popconfirm in controlled mode (with the PopconfirmRoot `triggerId` prop).
     */
    id?: string | undefined
  }

export namespace PopconfirmTrigger {
  export type State = PopconfirmTriggerState
  export type Props<Payload = unknown> = PopconfirmTriggerProps<Payload>
}
