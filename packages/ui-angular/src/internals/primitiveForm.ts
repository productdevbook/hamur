/** Angular's `fieldControl` and `hiddenInput` capabilities (01 · The primitive, rule 6). */
import {
  DestroyRef,
  Injector,
  Renderer2,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  isSignal,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import type { AnyInstance, Primitive, Tracker } from '@hamur/ui-core/primitive/index'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { FieldControlLink } from '@hamur/ui-dom/primitive/fieldControl'
import { bindPart } from '@hamur/ui-dom/primitive/index'
import type { Unbind } from '@hamur/ui-dom/primitive/index'
import { injectFieldContext } from './fieldContext'
import { injectFormContext } from './formContext'
import { createBaseUiId } from './ids'
import { injectLabelable } from './labelable'
import { useAriaLabelledBy, useObservedAttribute } from './labelableHooks'
import { lazy, toRef } from './refs'
import { derived, evaluation, instanceOf } from './primitive'
import type { Root } from './primitive'
import { markAdded } from './ssr'

type Props = Record<string, unknown>
type Attrs = Record<string, string | undefined>

export interface FormHost {
  readonly primitive: Primitive
  readonly slot: string
  readonly element: HTMLElement
  readonly inputs: Record<string, unknown>
  readonly server: boolean
  readonly options: Signal<Props>
  instance(): AnyInstance
  revise(): void
  expose(sync: () => void): void
  derive<T>(run: (instance: AnyInstance, tracker: Tracker) => T): Signal<T>
  evaluate(slot: string): { attrs: Signal<Attrs>; present: Signal<boolean> }
}

function injectHiddenInputs(
  host: FormHost,
  slots: readonly string[],
  onInput: (input: HTMLInputElement | null) => void,
) {
  const renderer = inject(Renderer2)
  const elements = new Map<string, HTMLInputElement>()
  const unbinds = new Map<string, Unbind>()
  const remove = (name: string) => {
    unbinds.get(name)?.()
    unbinds.delete(name)
    elements.get(name)?.remove()
    if (name === 'input') onInput(null)
    elements.delete(name)
  }
  for (const [index, name] of slots.entries()) {
    const evaluated = host.evaluate(name)
    const written = new Map<string, string>()
    effect(() => {
      const attrs = evaluated.attrs()
      const present = evaluated.present()
      untracked(() => {
        if (!present) {
          remove(name)
          written.clear()
          return
        }
        let element = elements.get(name)
        if (!element) {
          element = renderer.createElement('input') as HTMLInputElement
          let after: Node = host.element
          for (const earlier of slots.slice(0, index)) {
            after = elements.get(earlier) ?? after
          }
          renderer.insertBefore(host.element.parentNode, markAdded(element), after.nextSibling)
          elements.set(name, element)
          if (name === 'input') onInput(element)
          writeAttributes(element, attrs, written)
          if (!host.server) {
            unbinds.set(name, bindPart(host.instance(), name, element, {}, { presence: false }))
          }
        }
        writeAttributes(element, attrs, written)
        unbinds.get(name)?.update({})
      })
    })
  }
  inject(DestroyRef).onDestroy(() => {
    for (const name of elements.keys()) remove(name)
  })
  return { input: () => elements.get('input') ?? null }
}

/** A context of signals as plain values for `FieldControlLink`: a signal reads as its value, a method keeps its `this`. */
const bounds = new WeakMap<object, Map<unknown, unknown>>()
export function plain(target: any): any {
  const bound = bounds.get(target) ?? bounds.set(target, new Map()).get(target)!
  return new Proxy(target, {
    get(_, key) {
      const value = target[key]
      if (isSignal(value)) return value()
      return typeof value === 'function'
        ? (bound.get(value) ?? bound.set(value, value.bind(target)).get(value))
        : value
    },
  })
}

const prevented = (event: Event) =>
  (event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented

const pick = <T>(seen: Signal<{ value: T }>) => computed(() => seen().value)

export function injectFormControl(
  root: Root,
  slot: string,
  element: HTMLElement,
  inputs: Record<string, unknown>,
): { inputElement(): HTMLInputElement | null } | undefined {
  const { primitive } = root
  const host: FormHost = {
    primitive,
    slot,
    element,
    inputs,
    server: root.server,
    options: root.options!,
    instance: () => instanceOf(root),
    revise: () => root.revision.update((count) => count + 1),
    expose: (sync) => (root.syncField = sync),
    derive: (run) => pick(derived(root, run)),
    evaluate: (name) => evaluation(root, name, signal({})),
  }
  const capabilities = host.primitive.capabilities as Record<string, any>
  const { fieldControl, hiddenInput } = capabilities
  const control = fieldControl?.slot ?? hiddenInput?.control
  // The hidden input comes after the root, as every renderer's does.
  const placed = hiddenInput && host.slot === ('root' in host.primitive.slots ? 'root' : control)
  const linked = fieldControl && host.slot === control
  if (!placed && !linked) {
    return undefined
  }
  const field = injectFieldContext()
  const form = injectFormContext()
  const labelable = injectLabelable()
  const explicitLabelledBy = element.getAttribute('aria-labelledby') ?? undefined
  const native = element as HTMLInputElement

  let input: () => HTMLInputElement | null = () => null

  if (linked) {
    const link = lazy(() => new FieldControlLink(host.instance()))
    const ariaLabel = useObservedAttribute(element, 'aria-label')
    if (fieldControl.nativeValue) field.validation.inputRef.current = native
    const id = createBaseUiId()
    const injector = inject(Injector)
    const value = host.derive((instance, tracker) =>
      fieldControl.value(instance.view(tracker).state, host.options()),
    )
    const bound = host.derive((instance, tracker) => instance.view(tracker).state.inputElement)
    const fromInput = host.derive(
      (instance, tracker) =>
        fieldControl.labelable(instance.view(tracker).options) !== fieldControl.slot,
    )
    // The lookup of a label around the hidden input is the hook's: it runs when its inputs change.
    const labelledBy = useAriaLabelledBy({
      explicit: () =>
        (inputs.ariaLabelledBy as (() => string | undefined) | undefined)?.() ?? explicitLabelledBy,
      labelId: labelable.labelId,
      source: bound,
      enabled: fromInput,
      sourceId: () => (labelable.controlId() ?? host.options().id ?? `${id}-control`) as string,
      ariaLabel: () => (fieldControl.ariaLabelWins ? (ariaLabel() ?? undefined) : undefined),
    })
    const plainField = plain(field)
    const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
    const params = computed(() => ({
      ...link().prepare({
        value: value(),
        id,
        controlId: host.options().id as string | undefined,
        name: host.options().name as string | undefined,
        disabled: host.options().disabled,
        labelledBy: labelledBy(),
        ariaLabel: ariaLabel() ?? undefined,
        field: plainField,
        form,
        labelable: scope,
      }),
      findLabel: false,
    }))
    // First, so the Field's state is written before any part evaluates.
    effect(() => {
      const next = params()
      untracked(() => (link().write(next), host.revise()))
    })
    // The controlled value is the element's property: the attribute alone does not move a typed one.
    const show = () => {
      const text = untracked(value)
      if (text !== undefined) native.value = text
    }
    if (fieldControl.nativeValue) {
      effect(() => {
        void value()
        untracked(show)
      })
    }
    afterRenderEffect(() => {
      void [bound(), host.options()]
      const next = params()
      untracked(() => link().sync(next))
    })
    host.expose(() => (host.revise(), untracked(() => link().sync(params()))))
    // The user's handler is Angular's own listener and runs before these; `preventBaseUIHandler()` skips the Field's.
    const renderer = inject(Renderer2)
    const destroyRef = inject(DestroyRef)
    afterNextRender(() => {
      const listen = (type: string, own: (event: any) => void) =>
        renderer.listen(element, type, (event: Event) => prevented(event) || own(event))
      const stops = [
        listen('focus', () => link().focused(true)),
        listen('blur', () => link().blurred()),
        ...(fieldControl.nativeValue
          ? [
              listen('input', (event) => {
                link().changed(event)
                afterNextRender(show, { injector })
              }),
              listen('keydown', (event) => link().keydown(event)),
            ]
          : []),
      ]
      destroyRef.onDestroy(() => stops.forEach((stop) => stop()))
    })
  }
  if (placed) {
    const hidden = injectHiddenInputs(host, hiddenInput.slots, (created) => {
      field.validation.inputRef.current = created
      toRef((inputs.inputRef as (() => never) | undefined)?.())?.set(created)
    })
    input = hidden.input
  }
  return { inputElement: () => input() }
}
