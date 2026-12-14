import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Renderer2,
  afterNextRender,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { OutputEmitterRef, Provider } from '@angular/core'
import { phoneInputModel, phoneInputPrimitive } from '@hamur/ui-dom/phone-input'
import type { PhoneInputView } from '@hamur/ui-dom/phone-input'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { injectKindRenderer } from '../combobox/comboboxParts'
import { COMBOBOX_ITEM, COMBOBOX_ROOT } from '../combobox/context'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { useLabelableId } from '../internals/labelableHooks'
import { injectRoot, instanceOf, renderNow } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectFormControl } from '../internals/primitiveForm'
import { toRef } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSlotInput } from '../internals/slotInput'
import { injectSsrState, markAdded } from '../internals/ssr'
import { FLOATING_TREE } from '../internals/tree'

export { provideComboboxRoot } from '../combobox/comboboxParts'

interface Owner {
  [member: string]: any
}

const EDITS = ['beforeinput', 'input', 'keydown', 'paste', 'cut', 'drop', 'compositionend']

const PHONE_INPUT_TRIGGER = new InjectionToken<true>('BaseUiPhoneInputTrigger')

/** The Trigger's parts read their placement from it. */
export const providePhoneInputTrigger: Provider = { provide: PHONE_INPUT_TRIGGER, useValue: true }

const hasListeners = (output: OutputEmitterRef<unknown>) => {
  const listeners = (output as unknown as { listeners?: unknown }).listeners
  return Array.isArray(listeners) ? listeners.some(Boolean) : listeners !== null
}

/** Per Root, the hidden inputs of the number and the region it renders after its content. */
const hiddenInputs = new WeakMap<
  HTMLElement,
  { value: HTMLInputElement; country: HTMLInputElement; present: () => boolean; placed: boolean }
>()

function placeCountry(host: HTMLElement) {
  const inputs = hiddenInputs.get(host)
  if (!inputs?.placed) return
  if (!inputs.present()) inputs.country.remove()
  else if (inputs.value.nextSibling !== inputs.country) inputs.value.after(inputs.country)
}

/** Puts the hidden inputs of the number and the region (with `countryName`) last in the Root. */
export function appendPhoneInputHiddenInputs(host: HTMLElement) {
  const inputs = hiddenInputs.get(host)!
  host.appendChild(inputs.value)
  inputs.placed = true
  placeCountry(host)
}

/**
 * The popup root on the group element: the Combobox's renderer over the Phone Input's kind, the
 * hidden input of the number the Field validates, and the one of the region.
 */
export function injectPhoneInputRoot(owner: Owner): PartHooks {
  const root = injectRoot(phoneInputPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const field = injectFieldContext()
  const context = inject(COMBOBOX_ROOT)
  effect(() => untracked(() => context.ready.set(true)))
  const kind = injectKindRenderer(root)
  afterNextRender(() => (instanceOf(root).api as unknown as ComboboxRuntime).commit())
  const render = renderNow(inject(ApplicationRef))
  const tree = inject(FLOATING_TREE, { optional: true })
  const direction = injectDirection()
  const renderer = {
    rendering: kind.rendering,
    get holdEffects() {
      return kind.holdEffects
    },
    flushSync: (fn: () => void) => kind.flushSync(fn, render),
    defer: kind.defer,
    begin: kind.begin,
    get tree() {
      return tree?.() ?? undefined
    },
    get rtl() {
      return direction() === 'rtl'
    },
  }
  const value = injectSlotInput(root, 'valueInput')
  effect(() => {
    const ref = owner.inputRef()
    untracked(() => toRef(ref)?.set(value))
  })
  field.validation.inputRef.current = value
  const country = injectSlotElement<HTMLInputElement>(root, 'countryInput', 'input')
  hiddenInputs.set(host, {
    value,
    country: country.element,
    present: country.present,
    placed: false,
  })
  effect(() => {
    country.present()
    untracked(() => placeCountry(host))
  })
  inject(DestroyRef).onDestroy(() => {
    if (field.validation.inputRef.current === value) field.validation.inputRef.current = null
  })
  return {
    options: () => ({
      hasValueChangeHandler: hasListeners(owner.valueChange),
      loadMetadata: owner.loadMetadata(),
      getCountryName: owner.getCountryName(),
      renderer,
    }),
  }
}

/** The Trigger opens the picker; the Field's label names the Input, not it. */
export function injectPhoneInputTrigger(owner: Owner): PartHooks {
  return { attrs: () => ({ id: owner.id() }) }
}

/**
 * The number's input: the Field's labelled control, whose first text is the model's (the
 * controller writes every later one).
 */
export function injectPhoneInputInput(owner: Owner): PartHooks {
  const root = injectRoot(phoneInputPrimitive)
  const renderer = inject(Renderer2)
  const element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement
  const flush = renderNow(inject(ApplicationRef))
  // Before the Field's own blur: a blur in the task of a keystroke validates the new value.
  renderer.listen(element, 'blur', () => (flush(), root.syncField?.()))
  injectFormControl(root, 'control', element, owner)
  useLabelableId({ id: () => owner.id() })
  let initial: string | undefined
  const first = () => {
    const instance = instanceOf(root)
    return (initial ??= phoneInputModel(
      instance.state as unknown as PhoneInputView,
      instance.options as never,
    ).text)
  }
  // The first text is the element's value with the caret at its end, as React's `defaultValue` is.
  const ssr = injectSsrState()
  if (!ssr.server && !untracked(ssr.hydrating)) {
    effect(() => {
      untracked(() => {
        const text = first()
        if (element.value !== text) element.value = text
        element.setSelectionRange(text.length, text.length)
      })
    })
  }
  return {
    bound: () => {
      const stops = EDITS.map((type) =>
        renderer.listen(element, type, () => (flush(), queueMicrotask(flush))),
      )
      return () => stops.forEach((stop) => stop())
    },
    attrs: () => ({ value: first() }),
  }
}

/** Per part, the text it shows unless the template gives its own (`appendPhoneInputText`). */
const texts = new WeakMap<HTMLElement, Text>()

function injectText(owner: Owner, read: (state: any) => string) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = markAdded(host.ownerDocument.createTextNode(''))
  texts.set(host, text)
  effect(() => {
    const next = read(owner.state())
    untracked(() => {
      if (text.data !== next) text.data = next
    })
  })
  inject(DestroyRef).onDestroy(() => text.remove())
}

export function appendPhoneInputText(host: HTMLElement) {
  const ownContent = Array.from(host.childNodes).some(
    (node) => node.nodeType !== 8 && !(node.nodeType === 3 && (node as Text).data.trim() === ''),
  )
  if (!ownContent) host.appendChild(texts.get(host)!)
}

/** The region of the item the part is in, else the country's. */
function injectItemRegion() {
  const item = inject(COMBOBOX_ITEM, { optional: true })
  return () => (item ? (item.value() as string) : undefined)
}

/** The Value: the country's name, or the placeholder. */
export function injectPhoneInputValue(owner: Owner): PartHooks {
  injectText(owner, (state) => state.name ?? state.placeholder ?? '')
  return {}
}

/** The Flag of the country, or of the item it is in. */
export function injectPhoneInputFlag(owner: Owner): PartHooks {
  const region = injectItemRegion()
  injectText(owner, (state) => state.flag ?? '')
  return { props: () => ({ region: region() }) }
}

/** The calling code of the country, or of the item it is in, placed in the Trigger, an item or beside the Input. */
export function injectPhoneInputCallingCode(owner: Owner): PartHooks {
  const region = injectItemRegion()
  const placement = inject(COMBOBOX_ITEM, { optional: true })
    ? 'item'
    : inject(PHONE_INPUT_TRIGGER, { optional: true })
      ? 'trigger'
      : 'outside'
  injectText(owner, (state) => state.text ?? '')
  return { props: () => ({ region: region(), placement }) }
}
