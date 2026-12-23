import { createComponent, isHydrating, merge, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { paymentCardPrimitive } from '@hamur/ui-dom/payment-card'
import type { PaymentCardInputApi } from '@hamur/ui-dom/payment-card'
import { createParts, useRootInstance } from '../internals/primitive'
import type { RootCapability, Tags } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'

/** The first text is the element's default; the controller writes every later one. */
const inputControl: RootCapability = (instance: AnyInstance, options, rest) => {
  const control = formControl(instance, options, rest)!
  const text = untrack(() => (instance.api as unknown as PaymentCardInputApi).model().text)
  const adopting = isHydrating()
  return {
    ...control,
    props: merge(control.props, {
      [isServer ? 'value' : 'prop:defaultValue']: text,
      get ref() {
        return [
          (control.props as Record<string, unknown>).ref,
          (element: HTMLInputElement) => {
            if (!adopting && element.value !== text) element.value = text
          },
        ]
      },
    }),
  }
}

export function createPaymentCardInput<P extends Primitive>(primitive: P, tags: Tags<P>) {
  const Input = createParts(primitive, tags, inputControl, (props) => {
    const root = useRootInstance(paymentCardPrimitive, 'PaymentCard')
    return () => ({ root, hasValueChangeHandler: props.onValueChange !== undefined })
  }).Root
  return (props: object): JSX.Element => createComponent(Input, props as never)
}
