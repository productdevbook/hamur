'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { parts } from '../root/PasswordInputRoot'

/**
 * A button that shows or hides the password. Its name stays "Show password" and `aria-pressed`
 * states whether the password is shown.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export const PasswordInputToggle = function PasswordInputToggle(props: PasswordInputToggle.Props) {
  // The type is always `button`, and disabled comes from the Root and the Field.
  const { type, disabled, form, ...rest } = props as PasswordInputToggle.Props & {
    type?: unknown
    disabled?: unknown
    form?: unknown
  }
  return <parts.Toggle {...(rest as object)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<PasswordInputToggle.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface PasswordInputToggleState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface PasswordInputToggleProps
  extends
    NativeButtonProps,
    Omit<BaseUIComponentProps<'button', PasswordInputToggleState>, 'type' | 'disabled' | 'form'> {}

export namespace PasswordInputToggle {
  export type State = PasswordInputToggleState
  export type Props = PasswordInputToggleProps
}
