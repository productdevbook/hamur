import {
  DestroyRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import { getAriaLabelledBy } from '@hamur/ui-core'
import type { FieldControlRegistration } from '@hamur/ui-core'
import { injectFieldContext } from './fieldContext'
import { createBaseUiId } from './ids'
import { injectLabelable } from './labelable'
import { injectSsrState } from './ssr'

/** Registers the control's id with the surrounding Field, and returns the id to render. */
export function useLabelableId(params: {
  id: () => string | null | undefined
  enabled?: () => boolean
}) {
  const labelable = injectLabelable()
  const defaultId = createBaseUiId()
  const source = Symbol('control')
  const ssr = injectSsrState()
  let hasRegistered = false
  let hadExplicitId = false

  const unregister = () => {
    if (hasRegistered && labelable.provided) {
      hasRegistered = false
      labelable.registerControlId(source, undefined)
    }
  }

  // Upstream registers in a layout effect: not on the server, and after the render that hydrates.
  effect(() => {
    if (!ssr.mounted()) {
      return
    }
    const id = params.id()
    const enabled = params.enabled?.() ?? true
    untracked(() => {
      if (!enabled || !labelable.provided) {
        unregister()
        return
      }
      let nextId: string | null | undefined
      if (id !== undefined) {
        hadExplicitId = true
        nextId = id
      } else if (hadExplicitId) {
        nextId = defaultId
      } else {
        // An id-less replacement claims the provider's fallback.
        labelable.resetControlId()
        return
      }
      hasRegistered = true
      labelable.registerControlId(source, nextId)
    })
  })

  inject(DestroyRef).onDestroy(unregister)

  return computed(() => {
    const enabled = params.enabled?.() ?? true
    return (enabled ? labelable.controlId() : undefined) ?? params.id() ?? defaultId
  })
}

/** An explicit id, else a generated one. */
export function useBaseUiId(idProp: () => string | undefined) {
  const generated = createBaseUiId()
  return computed(() => idProp() ?? generated)
}

const labelWatchers = new WeakMap<Document, Set<() => void>>()

function nodeHasLabel(node: Node) {
  return (
    node.nodeType === 1 &&
    ((node as Element).tagName === 'LABEL' || (node as Element).querySelector('label') !== null)
  )
}

/**
 * Calls `onChange` (in a microtask) after a `<label>` is added to or removed from the document, so
 * a control labelled by a native label notices one that mounts later. One observer per document
 * serves every control; it ignores mutations that move no label.
 */
function watchLabels(doc: Document, onChange: () => void) {
  let callbacks = labelWatchers.get(doc)
  if (!callbacks) {
    callbacks = observeLabels(doc)
    labelWatchers.set(doc, callbacks)
  }
  const set = callbacks
  set.add(onChange)
  return () => set.delete(onChange)
}

/**
 * The document's one label observer and the callbacks it calls. Its own function so the observer's
 * closure does not share a scope with the first caller's `onChange`: it lives as long as the
 * document, and that scope kept the first control (and the view holding it) after it was destroyed.
 */
function observeLabels(doc: Document) {
  const set = new Set<() => void>()
  const win = doc.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    new win.MutationObserver((records) => {
      const moved = records.some(
        (record) =>
          Array.from(record.addedNodes).some(nodeHasLabel) ||
          Array.from(record.removedNodes).some(nodeHasLabel),
      )
      if (moved) {
        for (const callback of Array.from(set)) {
          callback()
        }
      }
    }).observe(doc, { childList: true, subtree: true })
  }
  return set
}

/** The value of an attribute of `element` as a signal that follows changes made after the first read. */
export function useObservedAttribute(element: HTMLElement, name: string) {
  const value = signal<string | null>(element.getAttribute(name))
  const win = element.ownerDocument.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    const observer = new win.MutationObserver(() => value.set(element.getAttribute(name)))
    observer.observe(element, { attributes: true, attributeFilter: [name] })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  return value.asReadonly()
}

/** `aria-labelledby` for a control without a `<label>` that points at it through a registered label id. */
export function useAriaLabelledBy(params: {
  explicit: () => string | undefined
  labelId: () => string | undefined
  source: () => HTMLElement | null
  enabled: () => boolean
  sourceId: () => string | undefined
  ariaLabel: () => string | undefined
}) {
  const fallback = signal<string | undefined>(undefined)
  const generated = createBaseUiId()
  const hasAriaLabel = () => Boolean(params.ariaLabel()?.trim())

  const refresh = () =>
    untracked(() => {
      const sourceId = params.sourceId()
      fallback.set(
        params.explicit() || params.labelId() || hasAriaLabel() || !params.enabled()
          ? undefined
          : getAriaLabelledBy(params.source(), sourceId ? `${sourceId}-label` : generated),
      )
    })
  // A label that mounts or unmounts later changes the association without changing any input.
  let unwatch: (() => void) | undefined
  let watchedDocument: Document | undefined
  const watch = () => {
    const doc = untracked(params.source)?.ownerDocument
    if (doc && doc !== watchedDocument) {
      unwatch?.()
      watchedDocument = doc
      unwatch = watchLabels(doc, refresh)
    }
  }
  inject(DestroyRef).onDestroy(() => unwatch?.())
  // Runs after the render in which one of its inputs changed (and after the first one), like
  // upstream's layout effect with its dependencies. An `afterEveryRender` callback runs for every
  // switch on the page whenever any view renders, and reading `labels` is not cheap.
  afterRenderEffect(() => {
    void [params.explicit(), params.labelId(), params.enabled(), params.sourceId(), params.source()]
    void params.ariaLabel()
    watch()
    refresh()
  })

  return computed(
    () => params.explicit() ?? (hasAriaLabel() ? undefined : params.labelId()) ?? fallback(),
  )
}

/** Registers a label-like id (Field.Label, Fieldset.Legend) and unregisters it when it changes. */
export function useRegisteredLabelId(
  idProp: () => string | undefined,
  setLabelId: (update: (current: string | undefined) => string | undefined) => void,
) {
  const id = useBaseUiId(idProp)
  const ssr = injectSsrState()
  // Upstream registers in a layout effect: not on the server, and after the render that hydrates.
  effect((onCleanup) => {
    if (!ssr.mounted()) {
      return
    }
    const next = id()
    untracked(() => setLabelId(() => next))
    onCleanup(() =>
      untracked(() => setLabelId((current) => (current === next ? undefined : current))),
    )
  })
  return id
}

/** Publishes an id in the Field's `aria-describedby` while enabled. */
export function useFieldMessage(getId: () => string | undefined, getEnabled: () => boolean) {
  const { messageIds } = injectLabelable()
  effect((onCleanup) => {
    const id = getId()
    const enabled = getEnabled()
    if (!id || !enabled) {
      return
    }
    untracked(() => messageIds.update((ids) => ids.concat(id)))
    onCleanup(() => untracked(() => messageIds.update((ids) => ids.filter((item) => item !== id))))
  })
}

/** Registers a control (Switch, Field.Control) with the Field so Form can read and validate it. */
export function useRegisterFieldControl(options: {
  controlRef: FieldControlRegistration['controlRef']
  id: () => string | undefined
  value: () => unknown
  getValue?: () => unknown
  enabled: () => boolean
  name?: () => string | undefined
}) {
  const field = injectFieldContext()
  const source = Symbol('field-control')
  effect(() => {
    const enabled = options.enabled()
    const id = options.id()
    const value = options.value()
    const name = options.name?.()
    untracked(() => {
      if (!enabled) {
        field.registerFieldControl(source, undefined)
        return
      }
      field.registerFieldControl(source, {
        controlRef: options.controlRef,
        getValue: options.getValue,
        id,
        name,
        value,
      })
    })
  })
  inject(DestroyRef).onDestroy(() => field.registerFieldControl(source, undefined))
}
