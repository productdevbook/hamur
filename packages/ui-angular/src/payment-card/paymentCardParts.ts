import { DestroyRef, ElementRef, Renderer2, effect, inject, untracked } from '@angular/core'
import type { OutputEmitterRef } from '@angular/core'
import { getPaymentCardBrandLabel } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  paymentCardCvcPrimitive,
  paymentCardExpiryPrimitive,
  paymentCardNumberPrimitive,
  paymentCardPrimitive,
} from '@hamur/ui-dom/payment-card'
import { injectFormattedInputControl } from '../internals/formattedInput'
import { injectModel } from '../internals/instanceModel'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

interface Owner {
  readonly valueChange: OutputEmitterRef<any>
  readonly valueComplete: OutputEmitterRef<any>
  readonly type?: () => unknown
}

function injectPaymentCardInput(primitive: Primitive, owner: Owner): PartHooks {
  const root = injectRoot(paymentCardPrimitive)
  const element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement
  const id = element.getAttribute('id') ?? undefined
  const control = injectFormattedInputControl(
    primitive,
    { id: () => id, type: owner.type },
    () => {},
    [],
  )
  return {
    ...control,
    options: () => ({
      root: instanceOf(root),
      hasValueChangeHandler: hasListeners(owner.valueChange),
      onValueComplete: (value: string, details: unknown) =>
        owner.valueComplete.emit({ value, details }),
    }),
  }
}

const hasListeners = (output: OutputEmitterRef<unknown>) => {
  const listeners = (output as unknown as { listeners?: unknown }).listeners
  return Array.isArray(listeners) ? listeners.some(Boolean) : listeners !== null
}

export const injectPaymentCardNumber = (owner: Owner) =>
  injectPaymentCardInput(paymentCardNumberPrimitive, owner)
export const injectPaymentCardExpiry = (owner: Owner) =>
  injectPaymentCardInput(paymentCardExpiryPrimitive, owner)
export const injectPaymentCardCvc = (owner: Owner) =>
  injectPaymentCardInput(paymentCardCvcPrimitive, owner)

/** The brand's name; content the template gives replaces it. */
export function injectPaymentCardBrand(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const label = injectModel(injectRoot(paymentCardPrimitive), (state: any, options: any) =>
    getPaymentCardBrandLabel(state.brand, options.brands, options.labels),
  )
  let text: Text | null | undefined
  effect(() => {
    const next = label().value
    untracked(() => {
      if (text === undefined) {
        text = host.childNodes.length > 0 ? null : (renderer.createText('') as Text)
        if (text) renderer.appendChild(host, text)
      }
      if (text && text.data !== next) text.data = next
    })
  })
  inject(DestroyRef).onDestroy(() => text?.remove())
  return {}
}
