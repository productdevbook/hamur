'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import type { SpotlightHandle } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that opens the spotlight.
 * Renders a `<button>` element.
 */
export const SpotlightTrigger = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Trigger as unknown as SpotlightTrigger

export interface SpotlightTrigger {
  <Payload>(
    componentProps: SpotlightTriggerProps<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface SpotlightTriggerProps<Payload = unknown>
  extends NativeButtonProps, BaseUIComponentProps<'button', SpotlightTriggerState> {
  /**
   * A handle to associate the trigger with a spotlight.
   * Can be created with the Spotlight.createHandle() method.
   */
  handle?: SpotlightHandle<Payload> | undefined
  /**
   * A payload to pass to the spotlight when it is opened.
   */
  payload?: Payload | undefined
  /**
   * ID of the trigger. In addition to being forwarded to the rendered element,
   * it is also used to specify the active trigger for the spotlight in controlled mode (with the SpotlightRoot `triggerId` prop).
   */
  id?: string | undefined
}

export interface SpotlightTriggerState {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
  /**
   * Whether the spotlight is currently open and was opened by this trigger.
   */
  open: boolean
}

export namespace SpotlightTrigger {
  export type Props<Payload = unknown> = SpotlightTriggerProps<Payload>
  export type State = SpotlightTriggerState
}
