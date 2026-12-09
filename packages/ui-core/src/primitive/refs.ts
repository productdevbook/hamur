import { resolveProps } from './part'
import type { AttrEvaluator, IdRegistry } from './part'
import type { Field, Kit } from './store'
import type { AnyInstance, AttrRef, SlotRecord } from './types'

/**
 * The ids the renderers registered, by slot and key (rule 13): never read from the DOM. An
 * instance has one only when a slot of its primitive holds a `ref`.
 */
export function createIds(kit: Kit, instance: () => AnyInstance): IdRegistry {
  const ids: Record<string, Map<unknown, Field<string | undefined>>> = {}
  const of = (target: string, key: unknown) =>
    kit.of((ids[target] ??= new Map()), key, () => undefined)
  return {
    resolve(target, key, tracker) {
      const id = kit.read(of(target, key), tracker)
      const { host, primitive } = instance()
      if (id !== undefined || !host.id) return id
      // A present part the renderer has not registered yet: the id it will render (`host.id`).
      const slot = primitive.slots[target] as SlotRecord
      const { state, options } = instance().view(tracker)
      const props = resolveProps(slot, undefined)
      return slot.present.every((fn) => fn(state, options, props))
        ? host.id(target, key)
        : undefined
    },
    register(target, key, id, batch) {
      const f = of(target, key)
      batch(() => kit.write(f, id))
      return () => {
        if (f.value === id) batch(() => kit.write(f, undefined))
      }
    },
    forget(key) {
      for (const target in ids) {
        if (ids[target].get(key)?.value === undefined) kit.drop(ids[target], key)
      }
    },
  }
}

/** A `ref` entry: the id registered for the target part the key picks, absent while it is. */
export const evaluateRef: AttrEvaluator = (
  out,
  name,
  entry,
  owner,
  state,
  options,
  props,
  tracker,
) => {
  const { key, when, otherwise, '~ref': target, '~refs': targets = [target] } = entry as AttrRef
  if (when && !when(state, options, props)) {
    out[name] = otherwise?.(state, options, props)
    return
  }
  const picked = key?.(state)
  const at =
    typeof picked === 'object' && picked !== null && 'is' in picked && 'value' in picked
      ? picked.value
      : picked
  const ids =
    key && at === undefined ? [] : targets.map((each) => owner.ids!.resolve(each, at, tracker))
  // An explicitly empty id names nothing.
  out[name] = ids.length && ids.every(Boolean) ? ids.join(' ') : undefined
}
