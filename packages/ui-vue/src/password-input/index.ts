import type {
  PasswordInputChangeEventDetails,
  PasswordInputChangeReason,
  PasswordInputLabels,
} from '@hamur/ui-core'
import {
  passwordInputInputPrimitive,
  passwordInputInputTags,
  passwordInputPrimitive,
  passwordInputTags,
} from '@hamur/ui-dom/password-input'
import { useFieldContext, useLabelableContext, provideLabelable } from '../internals'
import { createParts, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'
import { namedButtonLife, nativeFormControl } from '../primitive-form'

export interface PasswordInputRootState {
  /** Whether the password is shown as text. */
  visible: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface PasswordInputInputState {
  disabled: boolean
  touched: boolean
  dirty: boolean
  valid: boolean | null
  filled: boolean
  focused: boolean
  /** Whether the password is shown as text. */
  visible: boolean
}

export interface PasswordInputToggleState {
  /** Whether the password is shown as text. */
  visible: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface PasswordInputIndicatorState {
  /** Whether the password is shown as text. */
  visible: boolean
}

export type PasswordInputRootLabels = PasswordInputLabels
export type PasswordInputRootChangeEventReason = PasswordInputChangeReason
export type PasswordInputRootChangeEventDetails = PasswordInputChangeEventDetails

export const PasswordInputRootDataAttributes = {
  /** Present while the password is shown as text. */
  visible: 'data-visible',
  /** Present when the password input is disabled. */
  disabled: 'data-disabled',
} as const

export const PasswordInputInputDataAttributes = {
  /** Present while the password is shown as text. */
  visible: 'data-visible',
  /** Present when the input is disabled. */
  disabled: 'data-disabled',
  /** Present when the input is in a valid state (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the input is in an invalid state (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the input has been touched (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the input's value has changed (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when the input is filled (when wrapped in Field.Root). */
  filled: 'data-filled',
  /** Present when the input is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const

export const PasswordInputToggleDataAttributes = {
  /** Present while the password is shown as text. */
  visible: 'data-visible',
  /** Present when the password input is disabled. */
  disabled: 'data-disabled',
} as const

export const PasswordInputIndicatorDataAttributes = {
  /** Present while the password is shown as text. */
  visible: 'data-visible',
} as const

/** Inside a Field the Field's labelable scope names the Input; a scope of our own would cut `Field.Label` off from it. */
const passwordInputRoot: RootCapability = {
  props: {},
  late: true,
  before() {
    const field = useFieldContext()
    if (!useLabelableContext().provided) provideLabelable()
    return () => ({ fieldDisabled: Boolean(field.disabled.value) })
  },
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

/** The type is the state, and disabled comes from the Root and the Field. */
const passwordInputInput: RootCapability = {
  ...nativeFormControl,
  props: { autoFocus: Boolean },
  outside:
    'Base UI: PasswordInputRootContext is missing. PasswordInput parts must be placed within <PasswordInput.Root>.',
  before() {
    const root = injectInstance(passwordInputPrimitive)
    if (!root) throw new Error(passwordInputInput.outside)
    return () => ({ root })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = nativeFormControl.setup(instance, props, attrs, expose, sync)
    return {
      ...control,
      attrs(rest) {
        const { type: _type, disabled: _disabled, ...kept } = rest
        return control.attrs(props.autoFocus ? { ...kept, autoFocus: true } : kept)
      },
    }
  },
}

const rootParts = createParts(passwordInputPrimitive, passwordInputTags, passwordInputRoot, {
  toggle: namedButtonLife('type', 'disabled', 'form'),
})
const inputParts = createParts(
  passwordInputInputPrimitive,
  passwordInputInputTags,
  passwordInputInput,
)

/**
 * Groups the input and the toggle that shows or hides the password, and holds whether it is
 * shown. Renders a `<div>` element.
 */
export const PasswordInputRoot = rootParts.Root

/**
 * The password field, a native input that works with Field as `Input` does. Its `type` is
 * `password`, or `text` while the password is shown. Renders an `<input>` element.
 */
export const PasswordInputInput = inputParts.Root

/**
 * A button that shows or hides the password. Its name stays "Show password" and `aria-pressed`
 * states whether the password is shown. Renders a `<button>` element.
 */
export const PasswordInputToggle = rootParts.Toggle

/**
 * The icon inside the toggle, always mounted and hidden from assistive technology; swap an eye
 * and an eye-off with CSS on `data-visible`. Renders a `<span>` element.
 */
export const PasswordInputIndicator = rootParts.Indicator

export const PasswordInput = {
  Root: PasswordInputRoot,
  Input: PasswordInputInput,
  Toggle: PasswordInputToggle,
  Indicator: PasswordInputIndicator,
}
