// Not upstream: TanStack Table v9 on Solid 2, for the styled Data Table item (packages/ui, BN-325).
// `@tanstack/solid-table` 9.3.1 is written for Solid 1 (it imports `solid-js/web`, `createComputed`,
// `mergeProps`, `batch` and `observable`, none of which Solid 2 has), so it does not load here.
// This module binds `@tanstack/table-core`'s `constructTable` to Solid 2 signals instead. It is
// typed structurally, as `dom/carousel-controls` is for Embla, so the adapter does not depend on
// TanStack: the app passes table-core's `constructTable` in.
import {
  createMemo,
  createRoot,
  createSignal,
  createEffect,
  getOwner,
  merge,
  onCleanup,
  runWithOwner,
  untrack,
  type Owner,
} from 'solid-js'

type Updater<T> = T | ((previous: T) => T)

type Observer<T> = ((value: T) => void) | { next?: (value: T) => void }

/** TanStack Store's `ReadonlyAtom` as table-core reads it. */
export interface TableReadonlyAtom<T> {
  (): T
  get: () => T
  subscribe: (observer: Observer<T>) => { unsubscribe: () => void }
}

/** TanStack Store's `Atom` as table-core writes it. */
export interface TableWritableAtom<T> extends TableReadonlyAtom<T> {
  set: (updater: Updater<T>) => void
}

/**
 * table-core's `TableReactivityBindings` (`features.coreReactivityFeature`), the shape
 * `constructTable` takes.
 */
export interface TableReactivity {
  createOptionsStore: false
  wrapExternalAtoms: false
  addSubscription: (subscription: { unsubscribe: () => void }) => void
  createWritableAtom: <T>(value: T, options?: { compare?: (a: T, b: T) => boolean }) => any
  createReadonlyAtom: <T>(fn: () => T, options?: { compare?: (a: T, b: T) => boolean }) => any
  untrack: <T>(fn: () => T) => T
  batch: (fn: () => void) => void
  schedule: (fn: () => void) => void
}

// An atom's `subscribe` (TanStack Store's, for an app's own listener): an effect in a root of its
// own, disposed by `unsubscribe` or with the owner.
function subscribeTo<T>(owner: Owner | null, read: () => T, observer: Observer<T>) {
  const notify = typeof observer === 'function' ? observer : (value: T) => observer.next?.(value)
  return runWithOwner(owner, () => {
    const dispose = createRoot((disposeRoot) => {
      createEffect(read, (value) => notify(value))
      return disposeRoot
    })
    onCleanup(dispose)
    return { unsubscribe: dispose }
  })
}

/**
 * Solid 2 bindings for table-core: a state slice is a signal, a derived slice a memo, both owned
 * by `owner` (so an atom first read inside a JSX expression is not disposed with it). table-core
 * writes only from handlers and from `schedule`d resets (a microtask, out of any memo, where Solid
 * 2 refuses a write). Solid 2 batches every write until its flush, so `batch` only runs the
 * function. The options stay a plain object that `createTable` makes live, and external atoms
 * (`options.atoms`) are not wrapped, so table-core never subscribes on its own.
 */
export function tableReactivity(owner: Owner | null = getOwner()): TableReactivity {
  return {
    createOptionsStore: false,
    wrapExternalAtoms: false,
    addSubscription: () => {},
    createWritableAtom: <T>(value: T, options?: { compare?: (a: T, b: T) => boolean }) => {
      // A table state slice is data, never a function (which `createSignal` would compute).
      const [read, write] = runWithOwner(owner, () =>
        createSignal<T>(value as Exclude<T, Function>, { equals: options?.compare }),
      )
      const set = (updater: Updater<T>) =>
        write((previous) =>
          typeof updater === 'function' ? (updater as (previous: T) => T)(previous) : updater,
        )
      const atom = (() => read()) as TableWritableAtom<T>
      atom.get = read
      atom.set = set
      atom.subscribe = (observer) => subscribeTo(owner, read, observer)
      return atom
    },
    createReadonlyAtom: <T>(fn: () => T, options?: { compare?: (a: T, b: T) => boolean }) => {
      const read = runWithOwner(owner, () => createMemo(fn, { equals: options?.compare }))
      const atom = (() => read()) as TableReadonlyAtom<T>
      atom.get = read
      atom.subscribe = (observer) => subscribeTo(owner, read, observer)
      return atom
    },
    untrack,
    batch: (fn) => fn(),
    schedule: (fn) => queueMicrotask(fn),
  }
}

interface TableOptionsShape {
  features: object
}

/**
 * A table from table-core's `constructTable`, live in Solid: `createTable(constructTable, options)`
 * in a component. `options` is read through getters, so `data`, `columns` or a controlled `state`
 * passed as getters (`get data() { return rows() }`) or Solid props are followed. The table's state
 * slices are signals: read `table.getRowModel()`, `table.atoms.pagination.get()` and the rest in
 * JSX, a memo or an effect. Everything is released with the owner.
 */
export function createTable<Options extends TableOptionsShape, Table>(
  construct: (options: Options) => Table,
  options: Options,
): Table {
  const reactivity = tableReactivity()
  const features = merge(options.features, { coreReactivityFeature: reactivity })
  // table-core copies the options into its own object, which a getter does not survive (the copy
  // is read untracked, once); the merged view is put back, so every later read of
  // `table.options` goes through `options`' getters.
  const view = { features, mergeOptions: (base: object, next: object) => merge(base, next) }
  const table = untrack(() => construct(merge(options, view) as unknown as Options))
  const target = table as unknown as { options: object }
  target.options = merge(target.options, options, view)
  return table
}

export { FlexRender, flexRender } from './FlexRender'
