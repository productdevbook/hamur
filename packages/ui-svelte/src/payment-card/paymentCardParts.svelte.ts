import { untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { PaymentCardInputApi } from '@hamur/ui-dom/payment-card'
import { useIdScope, useLabelableId } from '../internals/internals.svelte'
import { useFormControl } from '../internals/primitive-form.svelte'
import { nameComponent, useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

nameComponent('payment-card', 'PaymentCard')

/** An input's `root` and `hasValueChangeHandler` options. */
export function usePaymentCardInputRoot(_uid: string, authored: () => Props) {
  const root = useInstance('payment-card')
  if (!root) {
    throw new Error(
      'Base UI: PaymentCardRootContext is missing. PaymentCard parts must be placed within <PaymentCard.Root>.',
    )
  }
  return () => ({ root, hasValueChangeHandler: authored().onValueChange !== undefined })
}

/** The Field side of an input, whose first text is the element's default. */
export function usePaymentCardInput(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
  inputRef: () => any,
) {
  useIdScope(uid)
  useLabelableId({ id: () => restProps().id })
  const control = useFormControl(instance, uid, options, restProps, inputRef)
  const initialText = untrack(() => (instance.api as unknown as PaymentCardInputApi).model().text)
  const key = createAttachmentKey()
  // The first text is the element's default, whose caret an engine leaves at the start; a value write puts it at the end.
  const placeCaret = (element: HTMLInputElement) => {
    if (element.value === initialText && activeElement(ownerDocument(element)) !== element) {
      element.setSelectionRange(initialText.length, initialText.length)
    }
  }
  return {
    ...control,
    rest: () => ({ ...control.rest(), defaultValue: initialText, [key]: placeCaret }),
  }
}
