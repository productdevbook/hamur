import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { WritableSignal } from '@angular/core'
import type { Provider } from '@angular/core'
import { shouldRenderScrubCursor } from '@hamur/ui-core'
import { numberFieldPrimitive } from '@hamur/ui-dom/number-field'
import { platform } from '@hamur/ui-utils/platform'
import { appendNodes } from '../internals/dom'
import { injectTextControl } from '../internals/textControl'
import { hostAnchors } from '../internals/hostAnchors'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { markPlaceholder } from '../internals/ssr'

export const toOptionalNumber = (value: unknown) =>
  value === null || value === undefined || value === '' ? undefined : Number(value)

export const toNumber = (fallback: number) => (value: unknown) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

export const toSmallStep = toNumber(0.1)
export const toLargeStep = toNumber(10)
export const toStep = (value: unknown) => (value === 'any' ? 'any' : toNumber(1)(value))
export const toPixelSensitivity = toNumber(2)

/** The element of the scrub area a cursor sits in. */
const SCRUB_AREA_ELEMENT = new InjectionToken<HTMLElement>('BaseUiNumberFieldScrubArea')
export const provideScrubArea: Provider = {
  provide: SCRUB_AREA_ELEMENT,
  useFactory: () => inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
}

/** The Input: a text control of the primitive. */
export function injectNumberFieldInput(_owner: object): PartHooks {
  return injectTextControl(injectRoot(numberFieldPrimitive), (instance) =>
    (instance as unknown as { part(slot: string, props: object): never }).part('control', {}),
  )
}

/** The cursor is in the document body only while the pointer scrubs; a comment stays at its place. */
export function injectScrubAreaCursor(_owner: object): PartHooks {
  const root = injectRoot(numberFieldPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const area = inject(SCRUB_AREA_ELEMENT, { optional: true })
  if (!area) {
    throw new Error(
      'Base UI: NumberFieldScrubAreaContext is missing. NumberFieldScrubArea parts must be placed within <NumberField.ScrubArea>.',
    )
  }
  const shouldRender = derived(root, (instance, tracker) => {
    const state = instance.view(tracker).state as {
      scrubbing: boolean
      scrubArea: Element | null
      touchInput: boolean
      pointerLockDenied: boolean
    }
    return shouldRenderScrubCursor({
      isScrubbing: state.scrubbing && state.scrubArea === area,
      isWebKit: platform.engine.webkit,
      isTouchInput: state.touchInput,
      isPointerLockDenied: state.pointerLockDenied,
    })
  })
  let placeholder: Comment | null = null
  effect(() => {
    const render = shouldRender().value
    untracked(() => {
      if (!placeholder) {
        if (!host.parentNode) return
        placeholder = host.ownerDocument.createComment('base-ui-number-field-scrub-area-cursor')
        host.parentNode.insertBefore(placeholder, host)
        hostAnchors.set(host, placeholder)
        markPlaceholder(placeholder, host)
      }
      if (!render) host.remove()
      else if (host.parentNode !== host.ownerDocument.body)
        appendNodes(host.ownerDocument.body, host)
    })
  })
  inject(DestroyRef).onDestroy(() => {
    placeholder?.remove()
    host.remove()
  })
  return {}
}

const overrides = new WeakMap<object, WritableSignal<unknown>>()

/** What a part that wraps the Root (Color Picker's channel input) owns: the options it gives instead of its inputs. */
export const wrap = <T extends () => Record<string, unknown>>(owner: object, options: T): T => {
  if (!overrides.has(owner)) overrides.set(owner, signal(undefined))
  overrides.get(owner)!.set(options)
  return options
}

export function injectNumberFieldRoot(owner: object): PartHooks {
  if (!overrides.has(owner)) overrides.set(owner, signal(undefined))
  const wrapped = overrides.get(owner)!
  return {
    root: injectRoot(numberFieldPrimitive),
    options: () => (wrapped() as (() => Record<string, unknown>) | undefined)?.() ?? {},
  }
}
