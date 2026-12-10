'use client'
import type * as React from 'react'
import { passwordInputPrimitive, passwordInputTags } from '@hamur/ui-dom/password-input'
import type { PasswordInputLabels } from '@hamur/ui-core'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import type { REASONS } from '../../internals/reasons'

export const parts = createParts(passwordInputPrimitive, passwordInputTags)

/**
 * Groups the input and the toggle that shows or hides the password, and holds whether it is
 * shown. Renders a `<div>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export const PasswordInputRoot = function PasswordInputRoot(props: PasswordInputRoot.Props) {
  const { disabled } = useFieldRootContext()
  return <parts.Root {...(props as object)} fieldDisabled={disabled} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<PasswordInputRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PasswordInputRootState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface PasswordInputRootProps extends BaseUIComponentProps<
  'div',
  PasswordInputRootState
> {
  /**
   * Whether the password is shown as text.
   * This is the controlled counterpart of `defaultVisible`.
   */
  visible?: boolean | undefined
  /**
   * Whether the password is initially shown as text.
   * This is the uncontrolled counterpart of `visible`.
   * @default false
   */
  defaultVisible?: boolean | undefined
  /**
   * Callback fired before the visibility changes: on a toggle press, and when the form is
   * submitted or reset, or the page is restored from the back-forward cache while it is shown.
   */
  onVisibleChange?:
    | ((visible: boolean, eventDetails: PasswordInputRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Whether the input and the toggle should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the password input: `toggle`, the toggle's name when it has no `aria-label` or
   * `aria-labelledby` ("Show password"). It does not change with the state.
   */
  labels?: Partial<PasswordInputLabels> | undefined
}

export type PasswordInputRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.formSubmit
  | typeof REASONS.formReset
  | typeof REASONS.pageRestore
export type PasswordInputRootChangeEventDetails =
  BaseUIChangeEventDetails<PasswordInputRoot.ChangeEventReason>

export namespace PasswordInputRoot {
  export type State = PasswordInputRootState
  export type Props = PasswordInputRootProps
  export type Labels = PasswordInputLabels
  export type ChangeEventReason = PasswordInputRootChangeEventReason
  export type ChangeEventDetails = PasswordInputRootChangeEventDetails
}
