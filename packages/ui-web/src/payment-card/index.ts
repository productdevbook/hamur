import { getPaymentCardBrandLabel } from '@hamur/ui-core'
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
import { followInstance, instanceOf, provideInstance } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { defineControl } from '../internals/form'
import { defaultContent, formattedControl } from '../internals/formatted-input'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

// The root is defined first: an input reads its root's instance when it upgrades.
const root = defineParts(paymentCardPrimitive, paymentCardTags, {
  parts: {
    root: {
      options: (host) => changeEvents(host, ['brand']),
      bind: (_, instance, { host }) => provideInstance(host, instance),
    },
    brand: defaultContent((instance, element) => {
      const text = element.ownerDocument.createTextNode('')
      element.append(text)
      const stop = instance.watch((tracker) => {
        const { state, options } = instance.view(tracker) as { state: any; options: any }
        const label = getPaymentCardBrandLabel(state.brand, options.brands, options.labels)
        if (text.data !== label) text.data = label
      })
      return () => {
        stop()
        text.remove()
      }
    }),
  },
})

// A `name` on the visible input would submit the grouped text beside the digits.
const control = formattedControl(['name'], () => {})
const input: PartHooks = {
  ...control,
  lateCommit: true,
  options: (host) => ({ ...control.options?.(host), root: instanceOf(host, 'payment-card') }),
  bind(element, instance, context) {
    const stop = followInstance(context.host, 'payment-card', context.refresh)
    const unbind = control.bind?.(element, instance, context)
    return () => {
      stop?.()
      unbind?.()
    }
  },
}

const number = defineControl(paymentCardNumberPrimitive, paymentCardNumberTags, {
  parts: { root: input },
})
const expiry = defineControl(paymentCardExpiryPrimitive, paymentCardExpiryTags, {
  parts: { root: input },
})
const cvc = defineControl(paymentCardCvcPrimitive, paymentCardCvcTags, { parts: { root: input } })

/**
 * The inputs of a payment card: `<hamur-payment-card>` around `<hamur-payment-card-number>`,
 * `-expiry` and `-cvc`, each wrapping your `<input>`, and `<hamur-payment-card-brand>`. Each input
 * is a form control that submits its digits under its `name`.
 */
export const PaymentCard = {
  Root: root.Root,
  Number: number.Root,
  Expiry: expiry.Root,
  Cvc: cvc.Root,
  Brand: root.Brand,
}
