import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { paymentCardPrimitive, paymentCardTags } from '@hamur/ui-dom/payment-card'
import type { PaymentCardBrandChangeEventDetails } from '@hamur/ui-dom/payment-card'
import type { PaymentCardBrandInfo, PaymentCardLabels } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const parts = createParts(paymentCardPrimitive, paymentCardTags)

/**
 * Holds the brands and the one the number is recognized as, for the inputs inside it.
 * Renders a `<div>` element.
 */
export function PaymentCardRoot(props: PaymentCardRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface PaymentCardRootState {
  /** The id of the number's brand, `null` while it is not certain. */
  brand: string | null
  /** Whether the card is disabled. */
  disabled: boolean
  /** Whether the card is read-only. */
  readOnly: boolean
}

export interface PaymentCardRootProps
  extends
    PartProps<PaymentCardRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The brands a number is recognized as: their name, prefixes, lengths, grouping and the length
   * of the security code. Replaces the built-in table.
   */
  brands?: readonly PaymentCardBrandInfo[] | undefined
  /**
   * The ids of the brands that are accepted; a number of another one is invalid. Every brand by
   * default.
   */
  acceptedBrands?: readonly string[] | undefined
  /**
   * Callback fired when the number is recognized as another brand, with its id, or `null` while
   * it is not certain. Not fired for the initial value.
   */
  onBrandChange?:
    | ((brand: string | null, eventDetails: PaymentCardBrandChangeEventDetails) => void)
    | undefined
  /**
   * Whether focus moves to the next input of the card once a typed digit completes a value that
   * nothing can follow, and back on Backspace in an empty one. Tell people so in visible text.
   * @default false
   */
  autoAdvance?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the values.
   * @default false
   */
  readOnly?: boolean | undefined
  /** The names of the brands by id, and the messages of the errors. */
  labels?: Partial<PaymentCardLabels> | undefined
}

export namespace PaymentCardRoot {
  export type State = PaymentCardRootState
  export type Props = PaymentCardRootProps
}
