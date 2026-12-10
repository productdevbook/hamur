import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import { mergeDescribedBy, pickControlId } from '@hamur/ui-core'
import type { FieldScope } from '@hamur/ui-dom/field'
import { useLabelableContext } from './field'
import type { LabelableContext } from './field'
import { useBaseUiId } from './ids'

/**
 * The Labelable context a `Field.Root` and a `Field.Item` provide: one stable object of getters
 * over signals (the control id, the label id and the message ids). The caller provides it with
 * `<LabelableRootContext value={...}>`.
 */
export function createLabelable(): LabelableContext {
  const defaultId = useBaseUiId()()
  const parent = useLabelableContext()
  const [controlIdState, setControlIdState] = createSignal<string | null | undefined>(defaultId, {
    ownedWrite: true,
  })
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  const [messageIds, setMessageIds] = createSignal<string[]>([], { ownedWrite: true })
  const registrations = new Map<symbol, string | null>()
  const listeners = new Set<() => void>()

  // Solid has no "updated" hook: a sibling `<label for>` that mounted or unmounted is seen when
  // what the provider publishes changes.
  createEffect(
    () => [controlIdState(), labelId(), messageIds()],
    () => {
      for (const listener of listeners) {
        listener()
      }
    },
  )

  return {
    get controlId() {
      const current = controlIdState()
      return current === undefined ? defaultId : current
    },
    registerControlId(source, nextId) {
      if (nextId === undefined) {
        registrations.delete(source)
      } else {
        registrations.set(source, nextId)
      }
      setControlIdState(() => pickControlId(registrations, untrack(controlIdState)))
    },
    resetControlId() {
      if (registrations.size === 0) {
        setControlIdState(() => defaultId)
      }
    },
    get labelId() {
      return labelId()
    },
    setLabelId(update) {
      setLabelId(update)
    },
    setMessageIds(update) {
      setMessageIds(update)
    },
    get messageIds() {
      return messageIds()
    },
    addMessageId(id) {
      setMessageIds((ids) => ids.concat(id))
      return () => setMessageIds((ids) => ids.filter((item) => item !== id))
    },
    getDescriptionProps: (props) => mergeDescribedBy(props, parent.messageIds, messageIds()),
    subscribeUpdated(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    provided: true,
  }
}

/** The labelable scope as a Field part reads it: a new object when the control or label id changes. */
export function scopeOf(labelable: LabelableContext): () => FieldScope {
  return createMemo(() => ({
    controlId: labelable.controlId,
    labelId: labelable.labelId,
    setLabelId: labelable.setLabelId,
    setMessageIds: labelable.setMessageIds,
    getDescriptionProps: labelable.getDescriptionProps,
  }))
}
