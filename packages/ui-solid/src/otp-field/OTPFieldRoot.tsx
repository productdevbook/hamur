import { createComponent, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { otpFieldPrimitive, otpFieldTags } from '@hamur/ui-dom/otp-field'
import type { PartProps } from '../internals/Element'
import { CompositeList } from '../internals/composite'
import { useBaseUiId } from '../internals/ids'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import { useDirection } from '../direction-provider'
import type {
  OTPFieldRootChangeEventDetails,
  OTPFieldRootCompleteEventDetails,
  OTPFieldRootInvalidEventDetails,
  OTPFieldRootState,
  OTPValidationType,
} from './context'

// The Field's capability, with the list that gives each Input its index in the render order.
const otpFieldControl: RootCapability = (instance, options, props) => {
  const control = formControl(instance, options, props)
  const elementsRef = { current: [] as Array<HTMLElement | null> }
  return {
    ...control,
    props: merge(control.props, {
      get children() {
        return createComponent(CompositeList, {
          elementsRef,
          get children() {
            return props.children as JSX.Element
          },
        })
      },
    }),
  }
}

export const parts = createParts(
  otpFieldPrimitive,
  { root: otpFieldTags.root },
  otpFieldControl,
  (props) => {
    const direction = useDirection()
    const id = useBaseUiId()
    const renderer = createMemo(() => ({
      direction: direction(),
      id: id(),
      labelledBy: props['aria-labelledby'] as string | undefined,
    }))
    return () => ({ renderer: renderer() })
  },
)

/**
 * Groups all parts of the OTP field and manages its state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function OTPFieldRoot(props: OTPFieldRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type { OTPFieldRootState }

export interface OTPFieldRootProps
  extends
    PartProps<OTPFieldRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'onChange' | 'inputMode'
    > {
  /**
   * The id of the first input element.
   */
  id?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Hint for form autofill.
   * @default 'one-time-code'
   */
  autoComplete?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * The number of slots. Must match the number of rendered `OTPField.Input` parts.
   */
  length: number
  /**
   * Whether to submit the owning form once the value is complete.
   * @default false
   */
  autoSubmit?: boolean | undefined
  /**
   * Whether to visually mask the entered characters, like a password.
   * @default false
   */
  mask?: boolean | undefined
  /**
   * The virtual keyboard to show. Defaults to the one of the validation type.
   */
  inputMode?:
    | 'numeric'
    | 'text'
    | 'decimal'
    | 'tel'
    | 'search'
    | 'email'
    | 'url'
    | 'none'
    | undefined
  /**
   * The type of characters accepted.
   * @default 'numeric'
   */
  validationType?: OTPValidationType | undefined
  /**
   * Transforms the typed or pasted text before it is validated.
   */
  normalizeValue?: ((value: string) => string) | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the field value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * The value of the OTP field.
   */
  value?: string | undefined
  /**
   * The uncontrolled value of the OTP field when it's initially rendered.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the value changes.
   */
  onValueChange?:
    | ((value: string, eventDetails: OTPFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when typed or pasted text has characters the validation type rejects.
   */
  onValueInvalid?:
    | ((value: string, eventDetails: OTPFieldRootInvalidEventDetails) => void)
    | undefined
  /**
   * Callback fired when the value becomes complete.
   */
  onValueComplete?:
    | ((value: string, eventDetails: OTPFieldRootCompleteEventDetails) => void)
    | undefined
}

export namespace OTPFieldRoot {
  export type State = OTPFieldRootState
  export type Props = OTPFieldRootProps
}
