'use client'
import * as React from 'react'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { paymentCardPrimitive } from '@hamur/ui-dom/payment-card'
import type { PaymentCardInputApi } from '@hamur/ui-dom/payment-card'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { RootCapability, Tags } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'

const RootContext = instanceContext(paymentCardPrimitive)

/** The first text is the element's default; the controller writes every later one. */
const inputControl: RootCapability = (instance: AnyInstance, options, props) => {
  const control = formControl(instance, options, props)
  const [initialText] = React.useState(
    () => (instance.api as unknown as PaymentCardInputApi).model().text,
  )
  return { ...control, props: { ...control.props, defaultValue: initialText } }
}

export function createPaymentCardInput<P extends Primitive>(primitive: P, tags: Tags<P>) {
  const Input = createParts(primitive, tags, inputControl).Root as React.FC<any>
  return function PaymentCardInput(props: { id?: string | undefined; onValueChange?: unknown }) {
    const root = useRootInstance(RootContext, 'PaymentCard')
    useLabelableId({ id: props.id })
    return (
      <Input {...props} root={root} hasValueChangeHandler={props.onValueChange !== undefined} />
    )
  }
}
