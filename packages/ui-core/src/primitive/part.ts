import type { Tracker } from './reactive'
import type { AttrEntry, PartHandle, PartResult, PresenceBinding, SlotRecord } from './types'

type Props = Record<string, unknown>
type Out = Record<string, string | undefined>

/** The id registry of an instance whose primitive holds a `ref` (rule 13). */
export interface IdRegistry {
  resolve(target: string, key: unknown, tracker: Tracker | undefined): string | undefined
  register(
    target: string,
    key: unknown,
    id: string | undefined,
    batch: (fn: () => void) => void,
  ): () => void
  /** Drops the unread, unregistered ids of a key no part holds any more. */
  forget(key: unknown): void
}

/** What a part needs from its instance. */
export interface PartOwner {
  readonly name: string
  readonly ids: IdRegistry | undefined
  view(tracker: Tracker | undefined): { readonly state: object; readonly options: object }
  watch(fn: (tracker: Tracker | undefined) => void): () => void
  batch(fn: () => void): void
  /** A counter a part reads to be evaluated again when its exit ends. */
  counter(): { read(tracker: Tracker | undefined): number; bump(): void }
  /** Holds a keyed part's key; once the last hold is released, the instance forgets the key. */
  retain(key: unknown): () => void
  /** Puts a keyed part back in its slot's map when its key was forgotten while a renderer kept it. */
  touch(handle: PartHandle<any>): void
}

/**
 * How an attribute entry made by a kernel helper is evaluated: `names` and `ref` carry their own,
 * so a primitive that uses neither ships neither.
 */
export type AttrEvaluator = (
  out: Out,
  name: string,
  entry: object,
  owner: PartOwner,
  state: object,
  options: object,
  props: Props,
  tracker: Tracker | undefined,
) => void

/**
 * Evaluates a static attribute map with explicit arguments (rule 5). A constant is written as is,
 * a function with `(state, options, props)`, a helper's entry by its own evaluator.
 */
function evaluateAttrs(
  owner: PartOwner,
  map: Record<string, AttrEntry<any, any, any>>,
  state: object,
  options: object,
  props: Props,
  tracker: Tracker | undefined,
) {
  const out: Out = {}
  for (const name in map) {
    const entry = map[name]
    if (typeof entry === 'string') out[name] = entry
    else if (typeof entry === 'function') out[name] = entry(state, options, props)
    else
      (entry as typeof entry & { '~eval': AttrEvaluator })['~eval'](
        out,
        name,
        entry,
        owner,
        state,
        options,
        props,
        tracker,
      )
  }
  return out
}

const sameValues = (a: object, b: object) => {
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.is(a[key as keyof object], b[key as keyof object]))
  )
}

/** Whether two results of a part render the same: its presence, attributes and state values. */
export const samePart = (a: PartResult<any>, b: PartResult<any>) =>
  a.present === b.present && sameValues(a.attrs, b.attrs) && sameValues(a.state, b.state)

export function resolveProps(slot: SlotRecord, props: Props | undefined) {
  const resolved: Props = { ...props }
  for (const name in slot.props) {
    const fallback = slot.props[name].default
    if (resolved[name] === undefined && fallback !== undefined) resolved[name] = fallback
  }
  return resolved
}

// A class, so the methods every part shares are made once, not once per part (BN-581).
export class Part implements PartHandle<any> {
  props: Props | undefined = undefined
  // Presence (rule 4, `present`): while a bound part exits, it stays present until its exit ends.
  // `ended` is made by the first `bindPresence`: no exit can start before one.
  #owner: PartOwner
  #binding: PresenceBinding | undefined
  #exiting = false
  #last = true
  #ended: ReturnType<PartOwner['counter']> | undefined
  readonly slot: SlotRecord
  readonly key: unknown

  constructor(owner: PartOwner, slot: SlotRecord, key: unknown) {
    this.#owner = owner
    this.slot = slot
    this.key = key
  }

  evaluate(props?: Props, tracker?: Tracker): PartResult<any> {
    const { slot } = this
    const owner = this.#owner
    const { present, state: states } = slot
    if (this.key !== undefined) owner.touch(this)
    const { state, options } = owner.view(tracker)
    const resolved = resolveProps(slot, props)
    this.props = resolved
    const attrs = evaluateAttrs(owner, slot.attrs, state, options, resolved, tracker)
    let shown = true
    for (const fn of present) shown &&= fn(state, options, resolved)
    if (present.length) {
      this.#ended?.read(tracker)
      const binding = this.#binding
      if (binding) {
        if (!shown && this.#last && !this.#exiting) {
          this.#exiting = true
          binding.exit()
        } else if (shown && this.#exiting) {
          this.#exiting = false
          binding.cancel()
        }
      }
      this.#last = shown
      shown ||= this.#exiting
    }
    let partState: object = {}
    for (const fn of states) {
      partState =
        states.length === 1
          ? fn(state, options, resolved)
          : { ...partState, ...fn(state, options, resolved) }
    }
    return { attrs, present: shown, state: partState }
  }

  register(id: string | undefined) {
    const owner = this.#owner
    return owner.ids?.register(this.slot.name, this.key, id, owner.batch) ?? (() => {})
  }

  retain() {
    if (this.key === undefined) return () => {}
    this.#owner.touch(this)
    return this.#owner.retain(this.key)
  }

  bindPresence(next: PresenceBinding) {
    if (this.slot.present.length) this.#ended ??= this.#owner.counter()
    this.#binding = next
    return () => {
      if (this.#binding === next) {
        this.#binding = undefined
        this.#exiting = false
      }
    }
  }

  exited() {
    if (this.#exiting) {
      this.#exiting = false
      this.#ended!.bump()
    }
  }

  live(props?: Props, tracker?: Tracker) {
    const { slot } = this
    const owner = this.#owner
    const { state, options } = owner.view(tracker)
    return evaluateAttrs(owner, slot.live, state, options, resolveProps(slot, props), tracker)
  }

  watch(getProps: () => Props | undefined, onResult: (result: PartResult<any>) => void) {
    return this.#owner.watch((tracker) => onResult(this.evaluate(getProps(), tracker)))
  }
}
