import type { ReactiveCell, ReactiveHost } from '../controllable-state'

/** Records what an evaluation reads. */
export interface Tracker {
  read<T>(cell: ReactiveCell<T>): T
}

/**
 * What the kernel needs to make state reactive: a `ReactiveHost` that can also watch a function
 * (run it now and again when what it read changes) and batch writes, so a part is evaluated at
 * most once per update: the kernel's graph (`graph.ts`).
 */
export interface Reactivity extends ReactiveHost {
  watch(fn: (tracker: Tracker | undefined) => void): () => void
  batch<T>(fn: () => T): T
  /** Notifies the observers of the writes so far, inside a batch too. */
  settle(): void
}

export const read = <T>(cell: ReactiveCell<T>, tracker: Tracker | undefined): T =>
  tracker ? tracker.read(cell) : cell.get()
