/** The part of a store `syncControlledProp` reads and writes. */
export interface ControlledPropStore<State extends object> {
  readonly state: State
  set<Key extends keyof State>(key: Key, value: State[Key]): void
}

interface ControlledMode {
  /** Whether the prop was controlled on the first sync, as upstream caches it. */
  readonly first: boolean
  /** Whether it was controlled on the last sync, so a switch warns once and not on every sync. */
  last: boolean
}

const modes = new WeakMap<object, Map<PropertyKey, ControlledMode>>()

/**
 * Upstream's `ReactStore.useControlledProp`: writes a controlled prop into the store when it is
 * defined and differs from the store's value, and leaves the store alone when it is `undefined`
 * (the store holds the uncontrolled value and its default). It follows the prop both ways on every
 * call. In development, it takes the prop's first controlled-ness per store and key and logs
 * upstream's text when a call switches away from it.
 *
 * Adapters call it where upstream's layout effect runs: before the DOM updates, from the first
 * render on (the first call takes the mode), and again whenever the prop changes.
 */
export function syncControlledProp<State extends object, Key extends keyof State>(
  store: ControlledPropStore<State>,
  key: Key,
  controlled: State[Key] | undefined,
) {
  const isControlled = controlled !== undefined

  if (process.env.NODE_ENV !== 'production') {
    let storeModes = modes.get(store)
    if (!storeModes) {
      storeModes = new Map()
      modes.set(store, storeModes)
    }
    const mode = storeModes.get(key)
    if (!mode) {
      storeModes.set(key, { first: isControlled, last: isControlled })
    } else {
      if (isControlled !== mode.first && mode.last === mode.first) {
        console.error(
          `A component is changing the ${
            mode.first ? '' : 'un'
          }controlled state of ${String(key)} to be ${mode.first ? 'un' : ''}controlled. Elements should not switch from uncontrolled to controlled (or vice versa).`,
        )
      }
      mode.last = isControlled
    }
  }

  if (isControlled && !Object.is(store.state[key], controlled)) {
    store.set(key, controlled as State[Key])
  }
}
