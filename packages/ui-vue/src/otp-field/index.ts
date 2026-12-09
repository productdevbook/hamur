import { h } from 'vue'
import { REASONS } from '@hamur/ui-core'
import type { ChangeEventDetails, FieldRootState, OTPValidationType } from '@hamur/ui-core'
import { otpFieldPrimitive, otpFieldTags } from '@hamur/ui-dom/otp-field'
import { CompositeList, useCompositeListItem } from '../composite'
import { useDirection } from '../direction-provider'
import { useBaseUiId } from '../internals'
import { createParts } from '../primitive'
import type { PartLife } from '../primitive'
import { formControl, heldValue, rootControl } from '../primitive-form'
import { Separator } from '../separator'
import { skipWhenPrevented } from '../syntheticEvents'

export type { OTPValidationType }

export interface OTPFieldRootState extends FieldRootState {
  /** Whether all slots are filled. */
  complete: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** The number of OTP input slots. */
  length: number
  /** Whether the user should be unable to change the field value. */
  readOnly: boolean
  /** Whether the user must enter a value before submitting a form. */
  required: boolean
  /** The OTP value. */
  value: string
}

export interface OTPFieldInputState extends Omit<OTPFieldRootState, 'filled' | 'value'> {
  /** Whether this input contains a character. */
  filled: boolean
  /** The input index. */
  index: number
  /** The character rendered in this slot. */
  value: string
}

export type OTPFieldChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.keyboard
export type OTPFieldChangeEventDetails = ChangeEventDetails<OTPFieldChangeEventReason>

export type OTPFieldInvalidEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste
export interface OTPFieldInvalidEventDetails {
  reason: OTPFieldInvalidEventReason
  event: Event
}

export type OTPFieldCompleteEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste
export interface OTPFieldCompleteEventDetails {
  reason: OTPFieldCompleteEventReason
  event: Event
}

export const OTPFieldRootDataAttributes = {
  /** Present when the OTP field is complete. */
  complete: 'data-complete',
  /** Present when the OTP field is disabled. */
  disabled: 'data-disabled',
  /** Present when the OTP field has a value. */
  filled: 'data-filled',
  /** Present when an input of the OTP field is focused. */
  focused: 'data-focused',
  /** Present when the OTP field is read-only. */
  readOnly: 'data-readonly',
  /** Present when the OTP field is required. */
  required: 'data-required',
  /** Present when the field is in a valid state. */
  valid: 'data-valid',
  /** Present when the field is in an invalid state. */
  invalid: 'data-invalid',
  /** Present when the field has been touched. */
  touched: 'data-touched',
  /** Present when the field's value has changed. */
  dirty: 'data-dirty',
} as const

const held = heldValue()

/**
 * `formControl` with the direction, the first input's id and the Root's `aria-labelledby` given
 * to the primitive, the held value, and the inputs in a `CompositeList` (their index).
 */
const otpFieldControl: typeof formControl = {
  ...rootControl({
    displayName: 'OTPField',
    eager: 'event',
    active: (props) => !held.holding(props),
    before(props, attrs, changes) {
      const direction = useDirection()
      const id = useBaseUiId()
      const hold = held.before(props, attrs, changes)
      return () => ({
        ...hold(),
        renderer: {
          direction: direction.value,
          id: id.value,
          labelledBy: attrs['aria-labelledby'] as string | undefined,
        },
      })
    },
    init: held.sync,
    wrap: (slot) => (state) => [
      h(CompositeList, { elementsRef: { current: [] } }, { default: () => slot?.(state) ?? [] }),
    ],
  }),
  props: {},
}

const slotLife: PartLife = (_instance, props, attrs) => {
  const item = useCompositeListItem(() => ({ guess: true }))
  return {
    props: new Proxy(props, {
      get: (target, name: string) => (name === 'partKey' ? item.index.value : target[name]),
    }),
    attrs: skipWhenPrevented(attrs, 'focus', 'blur'),
    ref: item.ref,
  }
}

const parts = createParts(otpFieldPrimitive, otpFieldTags, otpFieldControl, { slot: slotLife })

/** Groups all OTP field parts and manages their state. Renders a `<div>` element and a hidden `<input>` beside. */
const OTPFieldRoot = parts.Root

/** An individual OTP character input. Renders an `<input>` element. */
const OTPFieldInput = parts.Slot

export const OTPField = { Root: OTPFieldRoot, Input: OTPFieldInput, Separator }

export { OTPFieldRoot, OTPFieldInput, Separator as OTPFieldSeparator }
