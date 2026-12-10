import { DestroyRef, ElementRef, Renderer2, effect, inject, untracked } from '@angular/core'
import {
  maskedInputModel,
  maskedInputPrimitive,
  warnMaskedInputInputProps,
} from '@hamur/ui-dom/masked-input'
import { injectFormattedInputControl, injectFormattedInputRoot } from '../internals/formattedInput'
import { injectModel } from '../internals/instanceModel'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { markAdded } from '../internals/ssr'

export const injectMaskedInputRoot = (owner: object): PartHooks =>
  injectFormattedInputRoot(injectRoot(maskedInputPrimitive), owner)

const MISPLACED = [
  'value',
  'defaultValue',
  'name',
  'required',
  'disabled',
  'pattern',
  'minLength',
  'maxLength',
] as const

export const injectMaskedInputInput = (owner: object): PartHooks =>
  injectFormattedInputControl(maskedInputPrimitive, owner, warnMaskedInputInputProps, MISPLACED)

/** The typed text, kept invisible so it only takes its width, then the rest of the template; content the template gives replaces them. */
export function injectMaskedInputGuide(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const guide = injectModel(
    injectRoot(maskedInputPrimitive),
    (state, options) => maskedInputModel(state, options).guide,
  )
  let spans: { typed: HTMLElement; remaining: HTMLElement } | null | undefined
  effect(() => {
    const { typed, remaining } = guide().value
    untracked(() => {
      if (spans === undefined) {
        if (host.childNodes.length > 0) {
          spans = null
        } else {
          const typedSpan = markAdded(renderer.createElement('span') as HTMLElement)
          typedSpan.setAttribute('data-typed', '')
          typedSpan.setAttribute('style', 'visibility: hidden;')
          const remainingSpan = markAdded(renderer.createElement('span') as HTMLElement)
          remainingSpan.setAttribute('data-remaining', '')
          host.appendChild(typedSpan)
          host.appendChild(remainingSpan)
          spans = { typed: typedSpan, remaining: remainingSpan }
        }
      }
      if (spans) {
        if (spans.typed.textContent !== typed) spans.typed.textContent = typed
        if (spans.remaining.textContent !== remaining) spans.remaining.textContent = remaining
      }
    })
  })
  inject(DestroyRef).onDestroy(() => {
    spans?.typed.remove()
    spans?.remaining.remove()
  })
  return {}
}
