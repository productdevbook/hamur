import { DestroyRef, Renderer2, effect, inject, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import { getHiddenInputStyle, handleHiddenInputInvalid } from '@hamur/ui-core'
import type { TreeController, getTreeHiddenInputs } from '@hamur/ui-dom'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import type { AnyFieldContext } from '../internals/fieldContext'
import { hostAnchors } from '../internals/hostAnchors'
import { toRef } from '../internals/refs'
import type { RefInput } from '../internals/refs'
import { markAdded } from '../internals/ssr'
import { hiddenInputType } from '../internals/hiddenInputs'

/**
 * Inserts `element` after `anchor`, or after the host: a root on an `ng-container` is a comment in
 * the document, and a detached host (a programmatic renderer's) leaves a node behind that marks
 * where its content ends. Returns whether it was placed.
 */
export function placeAfter(host: HTMLElement, element: Node, anchor?: Node | null) {
  const reference = anchor ?? (host.parentNode ? host : (hostAnchors.get(host as Element) ?? null))
  if (!reference?.parentNode) {
    return false
  }
  if (reference.nextSibling !== element) {
    reference.parentNode.insertBefore(markAdded(element), reference.nextSibling)
  }
  return true
}

/**
 * The form inputs of a tree root: the shared input (the Field's, which focuses the tree when the
 * form reports it invalid) and, for `multiple`, one hidden input per value. They are siblings
 * placed after `anchor()`, which the root renders first.
 */
export function useTreeHiddenInputs(options: {
  host: HTMLElement
  anchor: () => Node | null
  controller: Pick<TreeController, 'syncForm'>
  field: AnyFieldContext
  hidden: Signal<ReturnType<typeof getTreeHiddenInputs>>
  disabled: Signal<boolean>
  readOnly: () => boolean
  required: () => boolean
  name: Signal<string | undefined>
  form: () => string | undefined
  inputRef: () => RefInput<HTMLInputElement>
  onFocus: () => void
}) {
  const { host, field, hidden } = options
  const renderer = inject(Renderer2)
  const applied = createAppliedProps()
  let input: HTMLInputElement | null = null
  const entries = new Map<string, HTMLInputElement>()

  effect(() => {
    const { input: shared } = hidden()
    const isDisabled = options.disabled()
    const name = options.name()
    const props = {
      ...field.validation.getValidationProps(isDisabled, {
        onFocus: options.onFocus,
        onInput: (event: Event) => {
          const target = event.currentTarget as HTMLInputElement
          if (target.value !== shared.value) {
            target.value = shared.value
          }
        },
      }),
      ...shared,
      form: options.form(),
      type: hiddenInputType(
        field.provided,
        name,
        undefined,
        options.required(),
        options.inputRef(),
      ),
      disabled: isDisabled,
      readOnly: options.readOnly(),
      style: getHiddenInputStyle(name),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }
    untracked(() => {
      let element = input
      if (!element) {
        element = renderer.createElement('input') as HTMLInputElement
        if (!placeAfter(host, element, options.anchor())) {
          return
        }
        input = element
        field.validation.inputRef.current = element
        toRef(options.inputRef())?.set(element)
      }
      applyProps(element, props, applied)
      // React renders a controlled input's empty value as an attribute.
      if (props.value === '' && !element.hasAttribute('value')) element.setAttribute('value', '')
      options.controller.syncForm(element)
    })
  })

  effect(() => {
    const { entries: wanted } = hidden()
    const form = options.form()
    const isDisabled = options.disabled()
    untracked(() => {
      const keys = new Set(wanted.map((entry) => entry.key))
      for (const [key, element] of entries) {
        if (!keys.has(key)) {
          element.remove()
          entries.delete(key)
        }
      }
      let previous: Node | null = input
      for (const entry of wanted) {
        let element = entries.get(entry.key)
        if (!element) {
          element = renderer.createElement('input') as HTMLInputElement
          element.type = 'hidden'
          entries.set(entry.key, element)
        }
        element.name = entry.name
        element.value = entry.value
        element.disabled = isDisabled
        if (form) {
          element.setAttribute('form', form)
        } else {
          element.removeAttribute('form')
        }
        if (previous?.parentNode) {
          if (element.previousSibling !== previous) {
            previous.parentNode.insertBefore(markAdded(element), previous.nextSibling)
          }
        }
        previous = element
      }
    })
  })

  inject(DestroyRef).onDestroy(() => {
    if (input) {
      removeListeners(input, applied)
      input.remove()
      if (field.validation.inputRef.current === input) {
        field.validation.inputRef.current = null
      }
      toRef(untracked(options.inputRef))?.set(null)
    }
    input = null
    for (const element of entries.values()) {
      element.remove()
    }
    entries.clear()
    options.controller.syncForm(null)
  })
}
