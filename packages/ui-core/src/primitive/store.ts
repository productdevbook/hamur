import type { ReactiveCell } from '../controllable-state'
import type { Tracker } from './reactive'

/** A value kept plainly, with a cell made on its first read. */
export interface Field<T = unknown> {
  value: T
  cell?: ReactiveCell<T> | undefined
}

/** What a state key's store and the id registry get from their instance. */
export interface Kit {
  read<T>(field: Field<T>, tracker: Tracker | undefined): T
  write<T>(field: Field<T>, value: T): void
  /** The field of `key` in `map`, made from `initial()` on first use. */
  of<K, T>(map: Map<K, Field<T>>, key: K, initial: () => T): Field<T>
  /** Removes the field of `key` from `map` unless a watch reads it: `of` makes it again. */
  drop<K, T>(map: Map<K, Field<T>>, key: K): void
}

/** A state key: read through a tracker, written by `context.set` and `client`. */
export interface Store {
  view(tracker: Tracker | undefined): unknown
  write(value: unknown): void
  /** Drops what the store keeps for a key no part holds any more. */
  forget?(key: unknown): void
}

export const field = <T>(value: T): Field<T> => ({ value })
