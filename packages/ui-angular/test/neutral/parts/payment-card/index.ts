import {
  PaymentCardBrand,
  PaymentCardCvc,
  PaymentCardExpiry,
  PaymentCardNumber,
  PaymentCardRoot,
} from '../../../../src/payment-card'
import type { PartDef } from '../../renderer'

export const PaymentCard = {
  Root: {
    kind: 'part',
    directive: PaymentCardRoot,
    tag: 'div',
    outputs: {
      onBrandChange: ['brandChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Number: {
    kind: 'part',
    directive: PaymentCardNumber,
    tag: 'input',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueComplete: ['valueComplete', (event) => [event.value, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Expiry: {
    kind: 'part',
    directive: PaymentCardExpiry,
    tag: 'input',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueComplete: ['valueComplete', (event) => [event.value, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Cvc: {
    kind: 'part',
    directive: PaymentCardCvc,
    tag: 'input',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueComplete: ['valueComplete', (event) => [event.value, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Brand: {
    kind: 'part',
    directive: PaymentCardBrand,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
