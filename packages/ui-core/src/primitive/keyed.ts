import { field } from './store'
import type { Field, Kit, Store } from './store'
import type { AnyInstance, Keyed } from './types'

const contains = (value: unknown, key: unknown) =>
  value instanceof Set
    ? value.has(key)
    : Array.isArray(value)
      ? value.includes(key)
      : Object.is(value, key)

/**
 * A keyed state key (rule 5): one field per key asked for through `.is(key)` and `.has(key)`, so a
 * write reaches only the readers whose answer changed. Reached only through `keyed()`.
 */
export function keyedStore(initial: unknown, kit: Kit): Store {
  const whole = field(initial)
  const is = new Map<unknown, Field<boolean>>()
  const has = new Map<unknown, Field<boolean>>()
  return {
    view: (tracker): Keyed<unknown> => ({
      get value() {
        return kit.read(whole, tracker)
      },
      is: (key) =>
        kit.read(
          kit.of(is, key, () => Object.is(whole.value, key)),
          tracker,
        ),
      has: (key) =>
        kit.read(
          kit.of(has, key, () => contains(whole.value, key)),
          tracker,
        ),
    }),
    write(value) {
      const previous = whole.value
      if (!Object.is(previous, value)) {
        kit.write(whole, value)
        const before = is.get(previous)
        const after = is.get(value)
        if (before) kit.write(before, false)
        if (after) kit.write(after, true)
        for (const [key, f] of has) kit.write(f, contains(value, key))
      }
    },
    forget(key) {
      kit.drop(is, key)
      kit.drop(has, key)
    },
  }
}

/**
 * A state key holding another instance (a checkbox's group), read as that instance's view bound
 * to the reader's tracker: a part that reads the other instance's state renders again when that
 * state changes. Reached only through `linked()`.
 */
export function linkedStore(initial: unknown, kit: Kit): Store {
  const whole = field(initial as AnyInstance | undefined)
  return {
    view(tracker) {
      const instance = kit.read(whole, tracker)
      return instance && { instance, ...instance.view(tracker) }
    },
    write: (value) => kit.write(whole, value as AnyInstance | undefined),
  }
}
