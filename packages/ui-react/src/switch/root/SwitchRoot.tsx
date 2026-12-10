'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { switchPrimitive, switchTags } from '@hamur/ui-dom/switch'
import { createParts } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { REASONS } from '../../internals/reasons'
import type { BaseUIChangeEventDetails } from '../../types'

export const parts = createParts(switchPrimitive, switchTags, formControl)

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * Represents the switch itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export const SwitchRoot = parts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<SwitchRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface SwitchRootState extends FieldRootState {
  /** Whether the switch is currently active. */
  checked: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to activate or deactivate the switch. */
  readOnly: boolean
  /** Whether the user must activate the switch before submitting a form. */
  required: boolean
  /** Whether a `checkedChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `checkedChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SwitchRootProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'span', SwitchRootState>, 'onChange'> {
  /**
   * The id of the hidden input element.
   *
   * When `nativeButton` is `true`, the id is applied to the root element.
   */
  id?: string | undefined
  /**
   * Whether the switch is currently active.
   *
   * To render an uncontrolled switch, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the switch is initially active.
   *
   * To render a controlled switch, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** A ref to access the hidden `<input>` element. */
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the switch is rendered outside the form.
   */
  form?: string | undefined
  /** Event handler called when the switch is activated or deactivated. */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: SwitchRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onCheckedChange` with the new value and its details, which
   * carry a `signal`. While its promise is pending, the switch shows the new value and its parts
   * have `data-pending`; when it rejects, the switch shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  checkedChangeAction?:
    | ((
        checked: boolean,
        eventDetails: ActionDetails<SwitchRoot.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `checkedChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: SwitchRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Whether the user should be unable to activate or deactivate the switch.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must activate the switch before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The value submitted with the form when the switch is on.
   * By default, switch submits the "on" value, matching native checkbox behavior.
   */
  value?: string | undefined
  /**
   * The value submitted with the form when the switch is off.
   * By default, unchecked switches do not submit any value, matching native checkbox behavior.
   */
  uncheckedValue?: string | undefined
}

export type SwitchRootChangeEventReason = typeof REASONS.none
export type SwitchRootChangeEventDetails = BaseUIChangeEventDetails<SwitchRoot.ChangeEventReason>

export namespace SwitchRoot {
  export type State = SwitchRootState
  export type Props = SwitchRootProps
  export type ChangeEventReason = SwitchRootChangeEventReason
  export type ChangeEventDetails = SwitchRootChangeEventDetails
}
