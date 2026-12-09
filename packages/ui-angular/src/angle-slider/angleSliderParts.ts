import { ElementRef, Renderer2, computed, effect, inject, untracked } from '@angular/core'
import { formatAngleSliderValue, prepareEvent } from '@hamur/ui-core'
import { retype, writeAttributes, writeShownValue } from '@hamur/ui-dom/primitive/attributes'
import type { BindOptions } from '@hamur/ui-dom/primitive/index'
import { angleSliderPrimitive, getAngleSliderValue } from '@hamur/ui-dom/angle-slider'
import type { AngleSliderApi } from '@hamur/ui-dom/angle-slider'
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

const INPUT_ATTRIBUTES = [
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'aria-valuetext',
  'tabindex',
] as const

const HOST_EVENTS: Record<string, string> = { change: 'input', focus: 'focusin', blur: 'focusout' }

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
  const staticTabIndex = host.getAttribute('tabindex') ?? undefined
  for (const name of INPUT_ATTRIBUTES) host.removeAttribute(name)
  const input = inject(Renderer2).createElement('input') as HTMLInputElement
  for (const type of ['keydown', 'focusin', 'focusout', 'input'])
    host.addEventListener(type, prepareEvent)
  const props = computed(() => ({
    'aria-label': owner.ariaLabel(),
    'aria-labelledby': owner.ariaLabelledBy(),
    'aria-describedby': owner.ariaDescribedBy(),
    'aria-valuetext': owner.ariaValueText(),
    getAriaValueText: owner.getAriaValueText() ?? undefined,
  }))
  const evaluated = evaluation(root, 'input', props)
  const attrs = computed<Record<string, string | undefined>>(() => {
    const tabIndex = owner.tabIndex() ?? staticTabIndex
    return { ...evaluated.attrs(), tabindex: tabIndex === undefined ? undefined : String(tabIndex) }
  })
  const written = new Map<string, string>()
  effect(() => {
    const next = attrs()
    untracked(() => {
      writeAttributes(input, next, written)
      writeShownValue(input, next.value)
    })
  })
  effect(() => {
    const ref = toRef(owner.inputRef())
    untracked(() => ref?.set(input))
  })

  const restore = () => {
    const given = untracked(props)
    writeShownValue(
      input,
      instanceOf(root)
        .part('input' as never, given)
        .evaluate(given).attrs.value,
    )
  }
  const listen: BindOptions['listen'] = (element, type, listener) => {
    const api = instanceOf(root).api as unknown as AngleSliderApi
    const stops: (() => void)[] = []
    const add = (name: string, run: (event: Event) => void, capture = false) => {
      const handle = (event: Event) => event.target === element && run(event)
      host.addEventListener(name, handle, capture)
      stops.push(() => host.removeEventListener(name, handle, capture))
    }
    const hostType = HOST_EVENTS[type] ?? type
    const call = (event: Event) => {
      listener(hostType === type ? event : retype(event, type))
      restore()
    }
    if (hostType !== type && type !== 'change') {
      add(
        hostType,
        (event) => api.isRestoringFocus() && (call(event), event.stopPropagation()),
        true,
      )
    }
    add(hostType, call)
    return () => stops.forEach((stop) => stop())
  }
  bindSlot(root, 'input', () => input, props, undefined, { presence: false, listen })

  mounts.set(host, () => appendNodes(host, markAdded(input)))
  return {}
}
