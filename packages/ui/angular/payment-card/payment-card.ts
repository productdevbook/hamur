import { Directive, computed, input } from '@angular/core'
import {
  PaymentCardRoot as PaymentCardRootPrimitive,
  PaymentCardNumber as PaymentCardNumberPrimitive,
  PaymentCardExpiry as PaymentCardExpiryPrimitive,
  PaymentCardCvc as PaymentCardCvcPrimitive,
  PaymentCardBrand as PaymentCardBrandPrimitive,
} from '@hamur/ui-angular/payment-card'
import {
  paymentCardClassName,
  paymentCardNumberClassName,
  paymentCardExpiryClassName,
  paymentCardCvcClassName,
  paymentCardBrandClassName,
} from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiPaymentCard]',
  hostDirectives: [
    {
      directive: PaymentCardRootPrimitive,
      inputs: [
        'brands',
        'acceptedBrands',
        'autoAdvance',
        'disabled',
        'readOnly',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: ['brandChange'],
    },
  ],
  host: { 'data-slot': 'payment-card', '[class]': 'computedClass()' },
})
class PaymentCard {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(paymentCardClassName, this.userClass()))
}

@Directive({
  selector: '[uiPaymentCardNumber]',
  hostDirectives: [
    {
      directive: PaymentCardNumberPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'autoComplete',
        'name',
        'form',
        'required',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueComplete', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'payment-card-number', '[class]': 'computedClass()' },
})
class PaymentCardNumber {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(paymentCardNumberClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPaymentCardExpiry]',
  hostDirectives: [
    {
      directive: PaymentCardExpiryPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'maxYears',
        'autoComplete',
        'placeholder',
        'name',
        'form',
        'required',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueComplete', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'payment-card-expiry', '[class]': 'computedClass()' },
})
class PaymentCardExpiry {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(paymentCardExpiryClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPaymentCardCvc]',
  hostDirectives: [
    {
      directive: PaymentCardCvcPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'type',
        'autoComplete',
        'name',
        'form',
        'required',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueComplete', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'payment-card-cvc', '[class]': 'computedClass()' },
})
class PaymentCardCvc {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(paymentCardCvcClassName, this.userClass()))
}

@Directive({
  selector: '[uiPaymentCardBrand]',
  hostDirectives: [{ directive: PaymentCardBrandPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'payment-card-brand', '[class]': 'computedClass()' },
})
class PaymentCardBrand {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(paymentCardBrandClassName, this.userClass()))
}

export { PaymentCard, PaymentCardBrand, PaymentCardCvc, PaymentCardExpiry, PaymentCardNumber }
