import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  Renderer2,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { OutputEmitterRef } from '@angular/core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { injectFieldContext } from './fieldContext'
import { useLabelableId } from './labelableHooks'
import { injectRoot, instanceOf, renderNow } from './primitive'
import type { PartHooks, Root } from './primitive'
import { toRef } from './refs'
import { injectSlotInput } from './slotInput'
import { injectSsrState } from './ssr'

interface Owner {
  [member: string]: any
}

const EDITS = ['beforeinput', 'input', 'keydown', 'paste', 'cut', 'drop', 'compositionend']

const hasListeners = (output: OutputEmitterRef<unknown>) => {
  const listeners = (output as unknown as { listeners?: unknown }).listeners
  return Array.isArray(listeners) ? listeners.some(Boolean) : listeners !== null
}

/**
 * The Root of a formatted input (MaskedInput, CurrencyInput): the `input` slot is an element of
 * its own, which the Root takes in as its last child once its content exists (`appendSlotInput`).
 */
export function injectFormattedInputRoot(root: Root, owner: Owner): PartHooks {
  const field = injectFieldContext()
  const hidden = injectSlotInput(root, 'input')
  effect(() => {
    const ref = owner.inputRef()
    untracked(() => toRef(ref)?.set(hidden))
  })
  field.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    if (field.validation.inputRef.current === hidden) field.validation.inputRef.current = null
  })
  return {
    options: () => ({
      hasValueChangeHandler: hasListeners(owner.valueChange),
      ...(owner.valueComplete && {
        onValueComplete: (value: string, details: unknown) =>
          owner.valueComplete.emit({ value, details }),
      }),
    }),
  }
}

/**
 * The Input of a formatted input: the Field's labelled control, whose first text is the model's
 * (the controller writes every later one). The props the Root owns are warned about once.
 */
export function injectFormattedInputControl(
  primitive: Primitive,
  owner: Owner,
  warn: (props: Record<string, unknown>) => void,
  misplaced: readonly string[],
): PartHooks {
  const root = injectRoot(primitive)
  const renderer = inject(Renderer2)
  const element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement
  const flush = renderNow(inject(ApplicationRef))
  // Before the Field's own blur: a blur in the task of a keystroke validates the new value.
  renderer.listen(element, 'blur', () => (flush(), root.syncField?.()))
  useLabelableId({ id: () => owner.id() })
  let initial: string | undefined
  if (!injectSsrState().server) {
    let seen: Record<string, unknown> | undefined
    effect(() => {
      const type = owner.type?.()
      untracked(() => {
        seen ??= Object.fromEntries(misplaced.map((name) => [name, owner[name]()]))
        warn({ type, ...seen })
      })
    })
  }
  const first = () =>
    (initial ??= (instanceOf(root).api as { model(): { text: string } }).model().text)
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
