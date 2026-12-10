import { createComponent, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  passwordInputInputPrimitive,
  passwordInputInputTags,
  passwordInputPrimitive,
} from '@hamur/ui-dom/password-input'
import type {
  FieldControlChangeEventDetails,
  FieldControlChangeEventReason,
  FieldControlProps,
  FieldControlState,
} from '../field/FieldControl'
import type { RenderProp } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'

const InputRoot = createParts(passwordInputInputPrimitive, passwordInputInputTags, formControl).Root

/**
 * The password field, a native input that works with [Field](https://base-ui.com/react/components/field)
 * as `Input` does. Its `type` is `password`, or `text` while the password is shown.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export function PasswordInputInput(props: PasswordInputInputProps): JSX.Element {
  const root = useRootInstance(passwordInputPrimitive, 'PasswordInput')
  return createComponent(
    InputRoot,
    merge(omit(props as Record<string, unknown>, 'type', 'disabled'), { root }) as never,
  )
}

export interface PasswordInputInputState extends FieldControlState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
}

export interface PasswordInputInputProps extends Omit<
  FieldControlProps,
  | 'type'
  | 'disabled'
  | 'autocomplete'
  | 'autocapitalize'
  | 'spellcheck'
  | 'className'
  | 'style'
  | 'render'
  | 'onValueChange'
> {
  className?: ((state: PasswordInputInputState) => string | undefined) | undefined
  style?:
    | Record<string, unknown>
    | string
    | ((state: PasswordInputInputState) => Record<string, unknown> | string | undefined)
    | undefined
  render?: RenderProp<PasswordInputInputState> | undefined
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: PasswordInputInputChangeEventDetails) => void)
    | undefined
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
  spellCheck?: boolean | 'true' | 'false' | undefined
}

export type PasswordInputInputChangeEventReason = FieldControlChangeEventReason
export type PasswordInputInputChangeEventDetails = FieldControlChangeEventDetails

export namespace PasswordInputInput {
  export type Props = PasswordInputInputProps
  export type State = PasswordInputInputState
  export type ChangeEventReason = PasswordInputInputChangeEventReason
  export type ChangeEventDetails = PasswordInputInputChangeEventDetails
}
