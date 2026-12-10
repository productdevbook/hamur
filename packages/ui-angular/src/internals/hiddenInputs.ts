import { DestroyRef, Renderer2, effect, inject, untracked } from '@angular/core'
import type { Props } from '@hamur/ui-core'
import { applyProps, createAppliedProps, removeListeners } from './applyProps'
import { injectFieldContext } from './fieldContext'
import { hostAnchors } from './hostAnchors'
import { toRef } from './refs'
import type { RefInput } from './refs'
import { markAdded } from './ssr'

/**
 * Whether the hidden input of a control needs to be a real input: it is only needed for
 * submission, constraint validation, autofill, Field validation or focus via `inputRef`.
 * Otherwise it can be `type="hidden"`, which password managers skip.
 */
export function hiddenInputType(
  inField: boolean,
  name: string | undefined,
  autoComplete: string | undefined,
  required: boolean,
  inputRef: unknown,
) {
  return inField || name || autoComplete || required || inputRef ? undefined : 'hidden'
}

export interface HiddenInputEntry {
  key: string
  name: string
  value: string
}

/**
 * The shared hidden input and, when given, one `type="hidden"` input per entry: siblings of the
 * host, which may be the comment of an `ng-container`, or its last children with `inside`. The
 * Field validates through the shared input.
 */
export function injectHiddenInputs(config: {
  host: Node
  props: () => Props
  entries: () => readonly HiddenInputEntry[]
  form: () => string | undefined
  disabled: () => boolean
  inputRef: () => RefInput<HTMLInputElement> | undefined
  inside?: boolean
}) {
  const renderer = inject(Renderer2)
  const field = injectFieldContext()
  const { host } = config
  const applied = createAppliedProps()
  const entries = new Map<string, HTMLInputElement>()
  let shared: HTMLInputElement | null = null

  const place = (element: HTMLElement, before?: Node | null) => {
    if (config.inside) return !!host.insertBefore(markAdded(element), before ?? null)
    // A root on an `ng-container` is a comment in the document; a detached host (a
    // programmatic renderer's) leaves a node behind that marks where its content ends.
    const anchor = host.parentNode ? host : (hostAnchors.get(host as Element) ?? null)
    if (!anchor?.parentNode) {
      return false
    }
    anchor.parentNode.insertBefore(markAdded(element), before ?? anchor.nextSibling)
    return true
  }

  effect(() => {
    const props = config.props()
    untracked(() => {
      if (!shared) {
        const element = renderer.createElement('input') as HTMLInputElement
        if (!place(element)) {
          return
        }
        shared = element
        field.validation.inputRef.current = element
        toRef(config.inputRef())?.set(element)
      }
      applyProps(shared, props, applied)
      // React renders a controlled input's empty value as an attribute.
      if (props.value === '' && !shared.hasAttribute('value')) shared.setAttribute('value', '')
    })
  })

  effect(() => {
    const wanted = new Map(config.entries().map((entry) => [entry.key, entry]))
    const form = config.form()
    const disabled = config.disabled()
    untracked(() => {
      for (const [key, element] of entries) {
        if (!wanted.has(key)) {
          element.remove()
          entries.delete(key)
        }
      }
      let previous: Node | null = shared
      for (const [key, entry] of wanted) {
        let element = entries.get(key)
        if (!element) {
          element = renderer.createElement('input') as HTMLInputElement
          element.type = 'hidden'
          entries.set(key, element)
        }
        element.name = entry.name
        element.value = entry.value
        element.disabled = disabled
        if (form) {
          element.setAttribute('form', form)
        } else {
          element.removeAttribute('form')
        }
        if (previous?.parentNode) {
          if (element.previousSibling !== previous) {
            previous.parentNode.insertBefore(markAdded(element), previous.nextSibling)
          }
        } else if (!element.parentNode) {
          place(element)
        }
        previous = element
      }
    })
  })

  inject(DestroyRef).onDestroy(() => {
    if (shared) {
      removeListeners(shared, applied)
      shared.remove()
    }
    shared = null
    for (const element of entries.values()) {
      element.remove()
    }
    entries.clear()
  })
}
