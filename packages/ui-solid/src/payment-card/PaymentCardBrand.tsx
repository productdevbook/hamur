import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getPaymentCardBrandLabel } from '@hamur/ui-core'
import { paymentCardPrimitive, paymentCardTags } from '@hamur/ui-dom/payment-card'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { PaymentCardRootState } from './PaymentCardRoot'

const labelOf = (state: any, options: any) =>
  getPaymentCardBrandLabel(state.brand, options.brands, options.labels)

/**
 * The name of the number's brand, empty while it is not certain. Put it in the Number's
 * `Field.Description`, and show a logo with `render`.
 * Renders a `<span>` element.
 */
export function PaymentCardBrand(props: PaymentCardBrandProps): JSX.Element {
  const instance = useRootInstance(paymentCardPrimitive, 'PaymentCard')
  const label = useSelect(instance, labelOf)
  return usePart(
    instance,
    'brand',
    merge(props, {
      get children() {
        return props.children === undefined ? label() : props.children
      },
    }) as never,
    paymentCardTags.brand,
  )
}

export interface PaymentCardBrandState extends PaymentCardRootState {
  /** The name of the brand, empty while it is not certain. */
  label: string
}

export interface PaymentCardBrandProps
  extends
    PartProps<PaymentCardBrandState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace PaymentCardBrand {
  export type State = PaymentCardBrandState
  export type Props = PaymentCardBrandProps
}
