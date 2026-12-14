import { ElementRef, Renderer2, computed, effect, inject, untracked } from '@angular/core'
import { prepareEvent } from '@hamur/ui-core'
import { retype, writeAttributes, writeShownValue } from '@hamur/ui-dom/primitive/attributes'
import type { BindOptions } from '@hamur/ui-dom/primitive/index'
import { imageComparePrimitive } from '@hamur/ui-dom/image-compare'
import type { ImageCompareApi } from '@hamur/ui-dom/image-compare'
import { injectDirection } from '../internals/direction'
import { appendNodes } from '../internals/dom'
import { injectOptimistic } from '../internals/optimistic'
import { bindSlot, evaluation, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { toRef } from '../internals/refs'
import { markAdded } from '../internals/ssr'

type Owner = Record<string, any>

const numberOr = (fallback: number) => (value: unknown) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

export const toValue = (value: unknown) =>
  value === null || value === undefined ? undefined : Number(value)
export const toDefaultValue = numberOr(50)
export const toStep = numberOr(1)
export const toLargeStep = numberOr(10)
export const toTabIndex = (value: number | string | null | undefined) =>
  value === null || value === undefined ? undefined : Number(value)

/** The value held until the next render, and the text direction. */
export function injectImageCompareRoot(owner: Owner): PartHooks {
  const root = injectRoot(imageComparePrimitive)
  const optimistic = injectOptimistic(root, owner, 'value')
  const direction = injectDirection()
  return { root, options: () => ({ ...optimistic(), direction: direction() }) }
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

export const appendImageCompareHandleInput = (host: HTMLElement) => mounts.get(host)?.()

/**
 * The handle's nested `<input type="range">`: rendered after the handle's content, evaluated as the
 * primitive's `input` slot, with the `aria-*` attributes and `tabindex` of the handle moved onto it.
 * Its events are the handle element's, so the handle's own listeners see them before the
 * primitive's handlers; a native `input` event is the primitive's `change`.
 */
export function injectImageCompareHandle(owner: Owner): PartHooks {
  const root = injectRoot(imageComparePrimitive)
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
    const api = instanceOf(root).api as unknown as ImageCompareApi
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
