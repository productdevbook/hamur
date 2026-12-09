'use client'
import * as React from 'react'
import { tooltipPrimitive, tooltipProviderPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import type { TooltipHandle } from '@hamur/ui-dom/tooltip'
import { instanceContext } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * An element to attach the tooltip to.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export const TooltipTrigger = function TooltipTrigger(props: UsePartProps) {
  const provider = React.useContext(instanceContext(tooltipProviderPrimitive))
  return Trigger({ ...props, provider })
} as unknown as TooltipTrigger

const Trigger = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip').Trigger

export interface TooltipTrigger {
  <Payload>(
    componentProps: TooltipTrigger.Props<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface TooltipTriggerState {
  /**
   * Whether the tooltip is currently open and was opened by this trigger.
   */
  open: boolean
}

export interface TooltipTriggerProps<Payload = unknown> extends BaseUIComponentProps<
  'button',
  TooltipTriggerState
> {
  /**
   * A handle to associate the trigger with a tooltip.
   */
  handle?: TooltipHandle<Payload> | undefined
  /**
   * A payload to pass to the tooltip when it is opened.
   */
  payload?: Payload | undefined
  /**
   * How long to wait before opening the tooltip on hover. Specified in milliseconds.
   * @default 600
   */
  delay?: number | undefined
  /**
   * Whether the tooltip should close when this trigger is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
  /**
   * How long to wait before closing the tooltip. Specified in milliseconds.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * If `true`, the tooltip will not open when interacting with this trigger.
   * Note that this doesn't apply the `disabled` attribute to the trigger element.
   * If you want to disable the trigger element itself, you can pass the `disabled` prop to the trigger element via the `render` prop.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace TooltipTrigger {
  export type State = TooltipTriggerState
  export type Props<Payload = unknown> = TooltipTriggerProps<Payload>
}
