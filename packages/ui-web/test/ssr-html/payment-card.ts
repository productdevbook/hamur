import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  paymentCardCvcPrimitive,
  paymentCardExpiryPrimitive,
  paymentCardNumberPrimitive,
  paymentCardPrimitive,
  paymentCardTags,
} from '@hamur/ui-dom/payment-card'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/payment-card/index'

const ROOT = paymentCardPrimitive as unknown as Primitive

const INPUTS = {
  number: [paymentCardNumberPrimitive as unknown as Primitive, 'Card number'],
  expiry: [paymentCardExpiryPrimitive as unknown as Primitive, 'Expiry date (MM/YY)'],
  cvc: [paymentCardCvcPrimitive as unknown as Primitive, 'Security code'],
} as const

const names = (slot: string) => nameOf(ROOT.name)(slot)

/** The tree of `paymentCardTree` without Fields: the Number, the Expiry and the Cvc. */
function paymentCard(): WebBuilder {
  return {
    tags: { ...paymentCardTags, number: 'input', expiry: 'input', cvc: 'input' },
    nameOf: names,
    authored: optionNames(ROOT),
    properties: ({ field: _, number: __, expiry: ___, cvc: ____, ...props }) => ({
      [names('root')]: authoredOf(ROOT, props).properties,
    }),
    markup({ field: _, number, expiry, cvc, ...props }) {
      const instance = serverInstance(ROOT, props)
      const defaults: Record<string, unknown> = { number, expiry, cvc }
      const inputs = Object.entries(INPUTS).map(([key, [target, label]]) => {
        const defaultValue = defaults[key]
        const own = serverInstance(target, { root: instance, defaultValue })
        const text = (own.api as unknown as { model(): { text: string } }).model().text
        const authored = authoredOf(target, { defaultValue }).attributes
        const html = `<${names(key)}${authored ? ` ${authored}` : ''}><input aria-label="${label}" value="${text}" ${attributesOf(own, 'root')}></${names(key)}>`
        own.destroy()
        return html
      })
      const html = element(
        names('root'),
        paymentCardTags.root,
        attributesOf(instance, 'root'),
        inputs.join(''),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const paymentCardBuilders = (): Record<string, WebBuilder> => ({
  'payment-card': paymentCard(),
})
