'use client'
import type * as React from 'react'
import { getPaymentCardBrandLabel } from '@hamur/ui-core'
import { paymentCardPrimitive, paymentCardTags } from '@hamur/ui-dom/payment-card'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { PaymentCardRootState } from '../root/PaymentCardRoot'

const RootContext = instanceContext(paymentCardPrimitive)
const labelOf = (state: any, options: any) =>
  getPaymentCardBrandLabel(state.brand, options.brands, options.labels)

/**
 * The name of the number's brand, empty while it is not certain. Put it in the Number's
 * `Field.Description`, and show a logo with `render`.
 * Renders a `<span>` element.
 */
export const PaymentCardBrand = function PaymentCardBrand(props: PaymentCardBrand.Props) {
  const instance = useRootInstance(RootContext, 'PaymentCard')
  const label = useSelect(instance, labelOf)
  const children = props.children === undefined ? label : props.children
  return usePart(instance, 'brand', { ...props, children }, paymentCardTags.brand)
} as unknown as React.ForwardRefExoticComponent<
  Omit<PaymentCardBrand.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface PaymentCardBrandState extends PaymentCardRootState {
  /** The name of the brand, empty while it is not certain. */
  label: string
}

export interface PaymentCardBrandProps extends BaseUIComponentProps<
  'span',
  PaymentCardBrandState
> {}

export namespace PaymentCardBrand {
  export type State = PaymentCardBrandState
  export type Props = PaymentCardBrandProps
}
