'use client'
import type * as React from 'react'
import {
  passwordInputInputPrimitive,
  passwordInputInputTags,
  passwordInputPrimitive,
} from '@hamur/ui-dom/password-input'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { BaseUIComponentProps } from '../../internals/types'
import type { Field, FieldControlState } from '../../field'

const InputRoot = createParts(passwordInputInputPrimitive, passwordInputInputTags, formControl)
  .Root as React.FC<any>
const RootContext = instanceContext(passwordInputPrimitive)

/**
 * The password field, a native input that works with [Field](https://base-ui.com/react/components/field)
 * as `Input` does. Its `type` is `password`, or `text` while the password is shown.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export const PasswordInputInput = function PasswordInputInput(props: PasswordInputInput.Props) {
  // The type is the state, and disabled comes from the Root and the Field.
  const { type, disabled, ...rest } = props as PasswordInputInput.Props & {
    type?: unknown
    disabled?: unknown
  }
  return <InputRoot {...rest} root={useRootInstance(RootContext, 'PasswordInput')} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<PasswordInputInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface PasswordInputInputState extends FieldControlState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
}

export interface PasswordInputInputProps extends Omit<
  BaseUIComponentProps<'input', PasswordInputInputState>,
  'type' | 'disabled' | 'autoComplete' | 'autoCapitalize' | 'spellCheck'
> {
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: PasswordInputInput.ChangeEventDetails) => void)
    | undefined
  /**
   * The default value of the input. Use when uncontrolled.
   */
  defaultValue?: Field.Control.Props['defaultValue'] | undefined
  /**
   * The value of the input. Use when controlled.
   */
  value?: React.ComponentProps<'input'>['value'] | undefined
  /**
   * The `autocomplete` token list. Use `'new-password'` on sign-up and password change forms.
   * @default 'current-password'
   */
  autoComplete?: string | undefined
  /**
   * The `autocapitalize` hint for virtual keyboards.
   * @default 'off'
   */
  autoCapitalize?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: React.ComponentProps<'input'>['spellCheck'] | undefined
}

export type PasswordInputInputChangeEventReason = Field.Control.ChangeEventReason
export type PasswordInputInputChangeEventDetails = Field.Control.ChangeEventDetails

export namespace PasswordInputInput {
  export type Props = PasswordInputInputProps
  export type State = PasswordInputInputState
  export type ChangeEventReason = PasswordInputInputChangeEventReason
  export type ChangeEventDetails = PasswordInputInputChangeEventDetails
}
