import {
  ApplicationRef,
  ElementRef,
  Renderer2,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Type, WritableSignal } from '@angular/core'
import { prepareEvent } from '@hamur/ui-core'
import { sliderThumbPrehydrationScript } from '@hamur/ui-dom'
import type { BindOptions } from '@hamur/ui-dom/primitive/index'
import {
  getSliderThumbIndex,
  getSliderValueText,
  getSliderViewValues,
  sliderPrimitive,
} from '@hamur/ui-dom/slider'
import type { SliderApi } from '@hamur/ui-dom/slider'
import { injectCSP } from '../internals/csp'
import { injectDefaultInputs } from '../internals/defaultInputs'
import { injectDirection } from '../internals/direction'
import { appendNodes } from '../internals/dom'
import { createBaseUiId } from '../internals/ids'
import { injectOptimistic } from '../internals/optimistic'
import {
  bindSlot,
  derived,
  evaluation,
  injectRoot,
  instanceOf,
  renderNow,
} from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { toRef } from '../internals/refs'
import { injectFormatLocale, injectSsrState, markAdded } from '../internals/ssr'

type Owner = Record<string, any>
type Props = Record<string, unknown>
type Attrs = Record<string, string | undefined>
type Alignment = 'center' | 'edge' | 'edge-client-only'

export interface SliderRootDefaultInputs {
  thumbAlignment?: Alignment
}

export interface SliderThumbMetadata {
  inputId: string | undefined
}

const numberOr = (fallback: number) => (value: unknown) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

export const toMin = numberOr(0)
export const toMax = numberOr(100)
export const toStep = numberOr(1)
export const toLargeStep = numberOr(10)
export const toMinSteps = numberOr(0)
export const toAlignment = (value: unknown) => value as Alignment | undefined
export const toIndex = (value: number | string | null | undefined) =>
  value === null || value === undefined ? undefined : Number(value)

export const injectDefaults = (owner: object) =>
  injectDefaultInputs<SliderRootDefaultInputs>(owner.constructor as Type<unknown>)

const overrides = new WeakMap<object, WritableSignal<unknown>>()
const overridesOf = (owner: object) =>
  overrides.get(owner) ?? overrides.set(owner, signal(undefined)).get(owner)!

/** Gives a part what it wraps: a Root `SliderOverrides`, a Thumb a function of its input's `aria-label` and `aria-valuetext`. */
export const wrap = <T>(owner: object, value: T): T => (overridesOf(owner).set(value), value)

/**
 * What a part that wraps the Root (Media Player's seek and volume bars) owns: its value, range and
 * disabled state, and what happens after a change or a commit.
 */
export interface SliderOverrides {
  options(): Props
  onValueChange?(value: unknown, details: unknown): void
  onValueCommitted?(value: unknown, details: unknown): void
}

export function injectSliderRoot(owner: Owner): PartHooks {
  const root = injectRoot(sliderPrimitive)
  const defaults = injectDefaults(owner)
  const direction = injectDirection()
  const flush = renderNow(inject(ApplicationRef))
  const optimistic = injectOptimistic(root, owner, 'value')
  const chain =
    (output: string, run: SliderOverrides['onValueChange']) =>
    (value: unknown, details: unknown) => {
      owner[output].emit({ value, details })
      run?.(value, details)
    }
  return {
    root,
    options: () => {
      const wrapped = overridesOf(owner)() as SliderOverrides | undefined
      return {
        ...optimistic(),
        thumbAlignment: owner.thumbAlignment() ?? defaults.thumbAlignment,
        renderer: {
          flushSync(update: () => void) {
            update()
            flush()
          },
          rtl: direction() === 'rtl',
        },
        ...(wrapped && {
          ...wrapped.options(),
          onValueChange: chain('valueChange', wrapped.onValueChange),
          onValueCommitted: chain('valueCommitted', wrapped.onValueCommitted),
        }),
      }
    },
    attrs: () => {
      const labelledBy = owner.ariaLabelledBy()
      return labelledBy === undefined ? {} : { 'aria-labelledby': labelledBy }
    },
  }
}

/** The label's id is derived from the root's: an `id` written on it is dropped, as upstream's Label drops its prop. While hydrating the element has the server's, which is the derived one. */
export function injectSliderLabel(_owner: object): PartHooks {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  if (!untracked(injectSsrState().hydrating)) element.removeAttribute('id')
  return {}
}

export function injectSliderOrientation() {
  const orientation = derived(
    injectRoot(sliderPrimitive),
    (instance, tracker) => instance.view(tracker).options.orientation,
  )
  return computed(() => orientation().value)
}

export function injectSliderValue(owner: Owner): PartHooks {
  const root = injectRoot(sliderPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const options = () =>
    root.options!() as { locale?: Intl.LocalesArgument; format?: Intl.NumberFormatOptions }
  const locale = injectFormatLocale(() => options().locale)
  const values = derived(root, (instance, tracker) => {
    const view = instance.view(tracker)
    return getSliderViewValues(view.state as never, view.options as never).values
  })
  effect(() => {
    const current = values().value
    const { formatted, text } = getSliderValueText(current, locale(), options().format)
    const children = owner.children()
    const next = (typeof children === 'function' ? children(formatted, current) : text) ?? ''
    untracked(() => {
      if (host.textContent !== next) host.textContent = next
    })
  })
  return { attrs: () => ({ 'aria-live': owner.ariaLive() }) }
}

const INPUT_ATTRIBUTES = [
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'aria-valuetext',
  'tabindex',
] as const

const HOST_EVENTS: Record<string, string> = { change: 'input', focus: 'focusin', blur: 'focusout' }

const retype = (event: Event, type: string) =>
  new Proxy(event, {
    get(target, key) {
      const value = key === 'type' ? type : Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })

/** A script a parser made never runs, so a document that stands in for the server does not run it either. */
function inertScript(document: Document, nonce: string | undefined) {
  const holder = document.createElement('div')
  holder.innerHTML = '<script></script>'
  const script = markAdded(holder.firstChild as HTMLScriptElement)
  if (nonce !== undefined) script.setAttribute('nonce', nonce)
  script.textContent = sliderThumbPrehydrationScript
  return script
}

const mounts = new WeakMap<HTMLElement, () => void>()

export const appendThumbInput = (host: HTMLElement) => mounts.get(host)?.()

const joinIds = (...lists: (string | undefined)[]) =>
  [...new Set(lists.flatMap((list) => list?.split(' ') ?? []).filter(Boolean))].join(' ') ||
  undefined

function write(element: HTMLInputElement, attrs: Attrs, written: Map<string, string>) {
  for (const name of written.keys()) {
    if (attrs[name] === undefined) {
      element.removeAttribute(name)
      written.delete(name)
    }
  }
  for (const name in attrs) {
    const value = attrs[name]
    if (value !== undefined && written.get(name) !== value) {
      if (name === 'style') element.style.cssText = value
      else element.setAttribute(name, value)
      written.set(name, value)
    }
  }
  if (attrs.value !== undefined && element.value !== attrs.value) element.value = attrs.value
}

/**
 * The thumb's nested `<input type="range">`: rendered after the thumb's content, evaluated as the
 * primitive's `input` slot, with the `aria-*` attributes and `tabindex` of the thumb moved onto it.
 * Its events are the thumb element's, so the thumb's own listeners see them before the primitive's
 * handlers; a native `input` event is the primitive's `change`.
 */
export function injectSliderThumb(owner: Owner): PartHooks {
  const root = injectRoot(sliderPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const ssr = injectSsrState()
  const csp = injectCSP()
  const key = createBaseUiId()
  const staticTabIndex = host.getAttribute('tabindex') ?? undefined
  for (const name of INPUT_ATTRIBUTES) host.removeAttribute(name)
  const input = renderer.createElement('input') as HTMLInputElement
  for (const type of ['keydown', 'focusin', 'focusout', 'input'])
    host.addEventListener(type, prepareEvent)
  let fixed: unknown
  const slotKey = () => (fixed ??= owner.index() ?? key)
  const given = (): Owner => (overridesOf(owner)() as (() => Owner) | undefined)?.() ?? {}
  const props = computed<Props>(() => ({
    key: slotKey(),
    index: owner.index(),
    disabled: owner.disabled(),
    'aria-label': given()['aria-label'] ?? owner.ariaLabel(),
    getAriaLabel: owner.getAriaLabel() ?? undefined,
    'aria-valuetext': given()['aria-valuetext'] ?? owner.ariaValueText(),
    getAriaValueText: owner.getAriaValueText() ?? undefined,
  }))
  const evaluated = evaluation(root, 'input', props)
  const attrs = computed<Attrs>(() => {
    const own = evaluated.attrs()
    const tabIndex = owner.tabIndex() ?? staticTabIndex
    return {
      ...own,
      'aria-labelledby': owner.ariaLabelledBy() ?? own['aria-labelledby'],
      'aria-describedby': joinIds(owner.ariaDescribedBy(), own['aria-describedby']),
      tabindex: tabIndex === undefined ? undefined : String(tabIndex),
    }
  })
  const written = new Map<string, string>()
  effect(() => {
    const next = attrs()
    untracked(() => write(input, next, written))
  })
  effect(() => {
    const ref = toRef(owner.inputRef())
    untracked(() => ref?.set(input))
  })

  const restore = () => {
    const value = instanceOf(root)
      .part('input' as never, untracked(props))
      .evaluate(untracked(props)).attrs.value
    if (value !== undefined && input.value !== value) input.value = value
  }
  const listen: BindOptions['listen'] = (element, type, listener) => {
    const api = instanceOf(root).api as unknown as SliderApi
    const stops: (() => void)[] = []
    const add = (name: string, run: (event: Event) => void, capture = false) => {
      const handle = (event: Event) => event.target === element && run(event)
      host.addEventListener(name, handle, capture)
      stops.push(() => host.removeEventListener(name, handle, capture))
    }
    const hostType = HOST_EVENTS[type] ?? type
    const call = (event: Event) => {
      listener(
        type === 'change' ? new Event('change') : hostType === type ? event : retype(event, type),
      )
      restore()
    }
    if (hostType !== type && type !== 'change') {
      add(
        hostType,
        (event) =>
          api.isRestoringFocus(untracked(slotKey)) && (call(event), event.stopPropagation()),
        true,
      )
    }
    add(hostType, call)
    return () => stops.forEach((stop) => stop())
  }
  bindSlot(root, 'input', () => input, props, undefined, { presence: false, listen })

  const last = derived(root, (instance, tracker) => {
    const { state, options } = instance.view(tracker) as { state: never; options: never }
    const thumb = { key: slotKey(), index: owner.index() }
    return (
      (options as { thumbAlignment: string }).thumbAlignment === 'edge' &&
      getSliderThumbIndex(state, options, thumb) ===
        getSliderViewValues(state, options).values.length - 1
    )
  })
  mounts.set(host, () => {
    appendNodes(host, markAdded(input))
    if (!untracked(last).value) return
    if (ssr.server) {
      appendNodes(host, inertScript(host.ownerDocument, untracked(csp).nonce))
    } else {
      const script = ssr.takeServerScript(host)
      if (script) appendNodes(host, script)
    }
  })
  return { root, props: () => ({ key: slotKey() }) }
}
