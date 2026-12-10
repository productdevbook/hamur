import type { AnyInstance, PartContext } from './types'
import type { ChangeDetails, ChangeSource } from './options'

/** Hears the instances renderers keep, their changes and their `destroy()` (rule 15). */
export interface InstanceWatcher {
  kept?(instance: AnyInstance): void
  changed?(instance: AnyInstance, key: string, value: unknown, details: ChangeDetails): void
  destroyed?(instance: AnyInstance): void
}

/** A part the binding runtime bound, while bound: what the agent bridge reads and presses. */
export interface BoundPart extends PartContext {
  readonly instance: AnyInstance
  readonly slot: string
}

/** What the binding runtime keeps of a bound part: its handlers, run for an event. */
export interface PartBinding {
  dispatch(event: Event): void
}

interface Realm {
  readonly kept: Set<AnyInstance>
  readonly watchers: Set<InstanceWatcher>
  readonly parts: Map<BoundPart, PartBinding>
  /**
   * `'agent'` while the agent bridge runs a step, so a change that does not go through the agent's
   * context (a press forwarded to a hidden input, a popup's open path) carries its source too; the
   * one dynamic scope, kept with the realm's other state (rule 8). Unset otherwise: the user's.
   */
  source?: ChangeSource | undefined
}

// Versioned and on `globalThis`, so two copies of core on a page share the registry. The only
// module state of the kernel and the binding runtime (rule 8).
const KEY = Symbol.for('@hamur/ui-core/primitive/realm@2')
const scope = globalThis as typeof globalThis & { [KEY]?: Realm }

export const realm: Realm = (scope[KEY] ??= {
  kept: new Set(),
  watchers: new Set(),
  parts: new Map(),
})

/**
 * Registers a watcher of the kept instances (rule 15): it hears each instance kept before it, then
 * each keep, change and `destroy()`. Returns the unwatch.
 */
export function watchInstances(watcher: InstanceWatcher): () => void {
  realm.watchers.add(watcher)
  for (const instance of realm.kept) {
    watcher.kept?.(instance)
  }
  return () => {
    realm.watchers.delete(watcher)
  }
}
