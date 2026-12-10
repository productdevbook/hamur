'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { togglePrimitive, toggleTags } from '@hamur/ui-core/toggle'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/types'
import type { BaseUIChangeEventDetails } from '../internals/createBaseUIEventDetails'
import type { REASONS } from '../internals/reasons'
import { toggleParent } from './toggleParent'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * A two-state button that can be on or off.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toggle](https://base-ui.com/react/components/toggle)
 */
export const Toggle = createParts(togglePrimitive, toggleTags, toggleParent).Root as unknown as {
  <Value extends string>(
    props: Toggle.Props<Value> & React.RefAttributes<HTMLButtonElement>,
  ): React.JSX.Element
}

export interface ToggleState {
  /**
   * Whether the toggle is currently pressed.
   */
  pressed: boolean
  /**
   * Whether the toggle should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether a `pressedChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `pressedChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface ToggleProps<Value extends string>
  extends NativeButtonProps, BaseUIComponentProps<'button', ToggleState> {
  /**
   * Whether the toggle button is currently pressed.
   * This is the controlled counterpart of `defaultPressed`.
   */
  pressed?: boolean | undefined
  /**
   * Whether the toggle button is currently pressed.
   * This is the uncontrolled counterpart of `pressed`.
   * @default false
   */
  defaultPressed?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Callback fired when the pressed state is changed.
   */
  onPressedChange?:
    | ((pressed: boolean, eventDetails: Toggle.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onPressedChange` with the new value and its details, which carry
   * a `signal`. While its promise is pending, the toggle shows the new value and has
   * `data-pending`; when it rejects, the toggle shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  pressedChangeAction?:
    | ((
        pressed: boolean,
        eventDetails: ActionDetails<Toggle.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `pressedChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: Toggle.ChangeEventDetails) => void) | undefined
  /**
   * A unique string that identifies the toggle when used
   * inside a toggle group.
   */
  value?: Value | undefined
}

export type ToggleChangeEventReason = typeof REASONS.none

export type ToggleChangeEventDetails = BaseUIChangeEventDetails<Toggle.ChangeEventReason>

export namespace Toggle {
  export type State = ToggleState
  export type Props<TValue extends string = string> = ToggleProps<TValue>
  export type ChangeEventReason = ToggleChangeEventReason
  export type ChangeEventDetails = ToggleChangeEventDetails
}
