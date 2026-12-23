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
  const own = control.props as Record<string, any>
  // Solid adds a lone handler again on each render, so one the controller makes mid-event drops it.
  const pair = (name: string) => [(_: null, event: FocusEvent) => own[name](event), null]
  return {
    ...control,
    props: merge(control.props, {
      onFocus: pair('onFocus'),
      onBlur: pair('onBlur'),
      [isServer ? 'value' : 'prop:defaultValue']: text,
      get ref() {
        return [
          own.ref,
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
