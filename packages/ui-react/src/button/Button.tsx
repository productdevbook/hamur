'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { createParts } from '../internals/primitive'
import type { BaseUIGenericEventDetails } from '../internals/createBaseUIEventDetails'
import type { REASONS } from '../internals/reasons'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/types'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * A button component that can be used to trigger actions.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Button](https://base-ui.com/react/components/button)
 */
export const Button = createParts(buttonPrimitive, buttonTags)
  .Root as unknown as React.ForwardRefExoticComponent<
  Omit<Button.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface ButtonState {
  /**
   * Whether the button should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether a `clickAction` run is pending.
   */
  pending: boolean
  /**
   * The reason the last `clickAction` run failed, until the next click starts.
   */
  actionError: unknown
}

export type ButtonClickEventReason = typeof REASONS.none
export type ButtonClickEventDetails = BaseUIGenericEventDetails<ButtonClickEventReason>

export interface ButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ButtonState> {
  /**
   * Whether the button should be focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * An async function run on click, after `onClick`, with the click event and its details, which
   * carry a `signal`. While its promise is pending, the button has `data-pending` and
   * `aria-disabled`, ignores further clicks and stays focusable.
   * It runs inside `startTransition`.
   */
  clickAction?:
    | ((event: Event, eventDetails: ActionDetails<ButtonClickEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `clickAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: ButtonClickEventDetails) => void) | undefined
}

export namespace Button {
  export type State = ButtonState
  export type Props = ButtonProps
  export type ClickEventReason = ButtonClickEventReason
  export type ClickEventDetails = ButtonClickEventDetails
}
