import { ElementRef, Renderer2, computed, effect, inject, untracked } from '@angular/core'
import { formatAngleSliderValue } from '@hamur/ui-core'
import { rangeInput } from '@hamur/ui-dom/range-input'
import { angleSliderPrimitive, getAngleSliderValue } from '@hamur/ui-dom/angle-slider'
import { appendNodes } from '../internals/dom'
import { injectModel } from '../internals/instanceModel'
import { injectOptimistic } from '../internals/optimistic'
import { bindSlot, evaluation, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { toRef } from '../internals/refs'
import { injectFormatLocale, injectSsrState, markAdded } from '../internals/ssr'

type Owner = Record<string, any>

const numberOr = (fallback: number) => (value: unknown) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

export const toValue = (value: unknown) =>
  value === null || value === undefined ? undefined : Number(value)
export const toDefaultValue = numberOr(0)
export const toStep = numberOr(1)
export const toLargeStep = numberOr(15)
export const toMarkerValue = (value: number | string) => Number(value)
export const toTabIndex = (value: number | string | null | undefined) =>
  value === null || value === undefined ? undefined : Number(value)

export function injectAngleSliderRoot(owner: Owner): PartHooks {
  const root = injectRoot(angleSliderPrimitive)
  const optimistic = injectOptimistic(root, owner, 'value')
  return {
    root,
    options: optimistic,
    attrs: () => {
      const labelledBy = owner.ariaLabelledBy()
      return labelledBy === undefined ? {} : { 'aria-labelledby': labelledBy }
    },
  }
}

/** The label's id is derived from the root's: an `id` written on it is dropped. While hydrating the element has the server's, which is the derived one. */
export function injectAngleSliderLabel(_owner: object): PartHooks {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  if (!untracked(injectSsrState().hydrating)) element.removeAttribute('id')
  return {}
}

export function injectAngleSliderMarker(owner: Owner): PartHooks {
  return { props: () => ({ value: owner.value() }) }
}

export function injectAngleSliderValue(owner: Owner): PartHooks {
  const root = injectRoot(angleSliderPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const options = () =>
    root.options!() as { locale?: Intl.LocalesArgument; format?: Intl.NumberFormatOptions }
  const locale = injectFormatLocale(() => options().locale)
  const value = injectModel(root, getAngleSliderValue)
  effect(() => {
    const current = value().value
    const formatted = formatAngleSliderValue(current, locale(), options().format)
    const children = owner.children()
    const next = (typeof children === 'function' ? children(formatted, current) : formatted) ?? ''
    untracked(() => {
      if (host.textContent !== next) host.textContent = next
    })
  })
  return {}
}

const mounts = new WeakMap<HTMLElement, () => void>()

export const appendAngleSliderThumbInput = (host: HTMLElement) => mounts.get(host)?.()

/**
 * The thumb's nested `<input type="range">`: rendered after the thumb's content, evaluated as the
 * primitive's `input` slot, with the `aria-*` attributes and `tabindex` of the thumb moved onto it.
 * Its events are the thumb element's, so the thumb's own listeners see them before the primitive's
 * handlers; a native `input` event is the primitive's `change`.
 */
export function injectAngleSliderThumb(owner: Owner): PartHooks {
  const root = injectRoot(angleSliderPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const props = computed(() => ({
    'aria-label': owner.ariaLabel(),
    'aria-labelledby': owner.ariaLabelledBy(),
    'aria-describedby': owner.ariaDescribedBy(),
    'aria-valuetext': owner.ariaValueText(),
    getAriaValueText: owner.getAriaValueText() ?? undefined,
  }))
  const { input, staticTabIndex, write, listen } = rangeInput(
    host,
    () => inject(Renderer2).createElement('input'),
    () => instanceOf(root),
    () => untracked(props),
  )
  const evaluated = evaluation(root, 'input', props)
  const attrs = computed<Record<string, string | undefined>>(() => {
    const tabIndex = owner.tabIndex() ?? staticTabIndex
    return { ...evaluated.attrs(), tabindex: tabIndex === undefined ? undefined : String(tabIndex) }
  })
  effect(() => {
    const next = attrs()
    untracked(() => write(next))
  })
  effect(() => {
    const ref = toRef(owner.inputRef())
    untracked(() => ref?.set(input))
  })

  bindSlot(root, 'input', () => input, props, undefined, { presence: false, listen })

  mounts.set(host, () => appendNodes(host, markAdded(input)))
  return {}
}
