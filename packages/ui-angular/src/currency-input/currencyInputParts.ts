import { DestroyRef, ElementRef, effect, inject, untracked } from '@angular/core'
import {
  currencyInputModel,
  currencyInputPrimitive,
  warnCurrencyInputInputProps,
  warnCurrencyInputSymbolPlacement,
} from '@hamur/ui-dom/currency-input'
import { injectFormattedInputControl, injectFormattedInputRoot } from '../internals/formattedInput'
import { injectModel } from '../internals/instanceModel'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState, markAdded } from '../internals/ssr'

export const injectCurrencyInputRoot = (owner: object): PartHooks =>
  injectFormattedInputRoot(injectRoot(currencyInputPrimitive), owner)

const MISPLACED = [
  'value',
  'defaultValue',
  'name',
  'required',
  'disabled',
  'min',
  'max',
  'step',
  'pattern',
  'minLength',
  'maxLength',
] as const

export const injectCurrencyInputInput = (owner: object): PartHooks =>
  injectFormattedInputControl(currencyInputPrimitive, owner, warnCurrencyInputInputProps, MISPLACED)

const symbols = new WeakMap<Element, Text>()

/** The currency text is the Symbol's content unless the template gives its own (`appendSymbolText`). */
export function injectCurrencyInputSymbol(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const root = injectRoot(currencyInputPrimitive)
  const text = markAdded(host.ownerDocument.createTextNode(''))
  const symbol = injectModel(root, (state, options) => currencyInputModel(state, options).symbol)
  const placement = injectModel(root, (_, options) => options.currencyPlacement)
  symbols.set(host, text)
  if (!injectSsrState().server) {
    effect(() => {
      const next = placement().value
      untracked(() => warnCurrencyInputSymbolPlacement(next))
    })
  }
  effect(() => {
    const next = symbol().value
    untracked(() => {
      if (text.data !== next) text.data = next
    })
  })
  inject(DestroyRef).onDestroy(() => text.remove())
  return {}
}

export function appendSymbolText(host: HTMLElement) {
  const ownContent = Array.from(host.childNodes).some(
    (node) => node.nodeType !== 8 && !(node.nodeType === 3 && (node as Text).data.trim() === ''),
  )
  if (!ownContent) host.appendChild(symbols.get(host)!)
}
