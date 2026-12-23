import {
  paymentCardCvcPrimitive,
  paymentCardCvcTags,
  paymentCardExpiryPrimitive,
  paymentCardExpiryTags,
  paymentCardNumberPrimitive,
  paymentCardNumberTags,
  paymentCardPrimitive,
  paymentCardTags,
} from '@hamur/ui-dom/payment-card'
import { createTextVNode } from 'vue'
import type { PaymentCardInputApi } from '@hamur/ui-dom/payment-card'
import { useLabelableId } from '../internals'
import { createParts, injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { formControl } from '../primitive-form'
import type { InputRef } from '../primitive-form'
import { isHydrating, isServerRendering } from '../server'

export { PAYMENT_CARD_BRANDS } from '@hamur/ui-core'
export type { PaymentCardBrandInfo, PaymentCardError, PaymentCardLabels } from '@hamur/ui-core'
export type {
  PaymentCardBrandChangeEventDetails,
  PaymentCardCvcChangeEventDetails,
  PaymentCardExpiryChangeEventDetails,
  PaymentCardInputEventDetails,
  PaymentCardNumberChangeEventDetails,
} from '@hamur/ui-dom/payment-card'

export interface PaymentCardRootState {
  /** The id of the number's brand, `null` while it is not certain. */
  brand: string | null
  /** Whether the card is disabled. */
  disabled: boolean
  /** Whether the card is read-only. */
  readOnly: boolean
}

export interface PaymentCardBrandState extends PaymentCardRootState {
  /** The name of the brand, empty while it is not certain. */
  label: string
}

export interface PaymentCardInputState {
  /** The id of the number's brand, `null` while it is not certain. */
  brand: string | null
  /** Whether the value is whole. */
  complete: boolean
  /** Whether the input has a value. */
  filled: boolean
  /** Whether the input is focused. */
  focused: boolean
  /** Whether the input is disabled. */
  disabled: boolean
  /** Whether the input is read-only. */
  readOnly: boolean
  /** Whether a value is required to submit the form. */
  required: boolean
  /** Whether the field has been touched. */
  touched: boolean
  /** Whether the field's value has changed. */
  dirty: boolean
  /** Whether the field is valid, `null` before it was validated. */
  valid: boolean | null
}

export type PaymentCardNumberState = PaymentCardInputState
export type PaymentCardExpiryState = PaymentCardInputState
export type PaymentCardCvcState = PaymentCardInputState

/** The first text is the element's default; the controller writes every later one. */
const paymentCardInput: RootCapability<{ inputRef?: InputRef | undefined }> = {
  ...formControl,
  props: { inputRef: formControl.props!.inputRef },
  outside:
    'Base UI: PaymentCardRootContext is missing. PaymentCard parts must be placed within <PaymentCard.Root>.',
  before(props, attrs) {
    const root = injectInstance(paymentCardPrimitive)
    if (!root) throw new Error(paymentCardInput.outside)
    useLabelableId({ id: () => attrs.id as string | undefined })
    return () => ({
      root,
      hasValueChangeHandler: props.onValueChange != null || attrs['onUpdate:value'] != null,
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = formControl.setup(instance, props, attrs, expose, sync)
    const fromServer = isServerRendering() || isHydrating()
    const text = (instance.api as unknown as PaymentCardInputApi).model().text
    let written: Element | undefined
    return {
      ...control,
      attrs: (rest) => control.attrs(fromServer ? { ...rest, defaultValue: text } : rest),
      element(element) {
        if (!element || element === written) return
        written = element
        if (!fromServer) (element as HTMLInputElement).value = text
      },
    }
  },
}

/** The brand's name; content the default slot gives replaces it. */
const brandLife: PartLife = () => ({
  children: (slot) => slot ?? (({ state }) => [createTextVNode(state.label)]),
})

const rootParts = createParts(paymentCardPrimitive, paymentCardTags, undefined, {
  brand: brandLife,
})
const numberParts = createParts(paymentCardNumberPrimitive, paymentCardNumberTags, paymentCardInput)
const expiryParts = createParts(paymentCardExpiryPrimitive, paymentCardExpiryTags, paymentCardInput)
const cvcParts = createParts(paymentCardCvcPrimitive, paymentCardCvcTags, paymentCardInput)

/**
 * Holds the brands and the one the number is recognized as, for the inputs inside it.
 * Renders a `<div>` element.
 */
export const PaymentCardRoot = rootParts.Root

/**
 * The card number, grouped as its brand prints it. Renders an `<input>` element and a hidden
 * `<input>` beside.
 */
export const PaymentCardNumber = numberParts.Root

/**
 * The month and year the card expires in. Renders an `<input>` element and a hidden `<input>`
 * beside.
 */
export const PaymentCardExpiry = expiryParts.Root

/**
 * The security code, as long as the one of the number's brand. Renders an `<input>` element and a
 * hidden `<input>` beside.
 */
export const PaymentCardCvc = cvcParts.Root

/**
 * The name of the number's brand, empty while it is not certain. Put it in the Number's
 * `FieldDescription`. Renders a `<span>` element.
 */
export const PaymentCardBrand = rootParts.Brand

export const PaymentCard = {
  Root: PaymentCardRoot,
  Number: PaymentCardNumber,
  Expiry: PaymentCardExpiry,
  Cvc: PaymentCardCvc,
  Brand: PaymentCardBrand,
}
