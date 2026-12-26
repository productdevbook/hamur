import { afterEach, expect, it } from 'vitest'
import {
  PaymentCard,
  PaymentCardBrand,
  PaymentCardCvc,
  PaymentCardExpiry,
  PaymentCardNumber,
} from '../../react/payment-card.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('groups three labelled card inputs and the detected brand', async () => {
  await render(
    <PaymentCard>
      <PaymentCardNumber defaultValue="4242" />
      <PaymentCardBrand />
      <PaymentCardExpiry />
      <PaymentCardCvc />
    </PaymentCard>,
  )
  for (const part of ['number', 'expiry', 'cvc']) {
    const input = slot('payment-card-' + part)!
    expect(input.tagName).toBe('INPUT')
    expect(input.classList.contains('tabular-nums')).toBe(true)
  }
  expect(slot('payment-card-brand')!.textContent).toBe('Visa')
})
