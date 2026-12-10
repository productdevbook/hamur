import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { passwordInputPrimitive, passwordInputTags } from '@hamur/ui-dom/password-input'
import type {
  PasswordInputChangeEventDetails,
  PasswordInputChangeReason,
  PasswordInputLabels,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useFieldContext } from '../internals/field'
import { createParts } from '../internals/primitive'

export const parts = createParts(passwordInputPrimitive, passwordInputTags, undefined, () => {
  const field = useFieldContext()
  return () => ({ fieldDisabled: field.disabled })
})

/**
 * Groups the input and the toggle that shows or hides the password, and holds whether it is
 * shown. Renders a `<div>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export function PasswordInputRoot(props: PasswordInputRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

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

export interface PasswordInputRootProps
  extends
    PartProps<PasswordInputRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
    | ((visible: boolean, eventDetails: PasswordInputRootChangeEventDetails) => void)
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

export type PasswordInputRootChangeEventReason = PasswordInputChangeReason
export type PasswordInputRootChangeEventDetails = PasswordInputChangeEventDetails

export namespace PasswordInputRoot {
  export type State = PasswordInputRootState
  export type Props = PasswordInputRootProps
  export type Labels = PasswordInputLabels
  export type ChangeEventReason = PasswordInputRootChangeEventReason
  export type ChangeEventDetails = PasswordInputRootChangeEventDetails
}
